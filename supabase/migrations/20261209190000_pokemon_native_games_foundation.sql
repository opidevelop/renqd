-- Native Pokémon daily games.
-- The existing pokemon_daily_game_progress, pokemon_daily_game_results,
-- pokemon_experience and pokemon_player_streaks tables are reused.
create table if not exists public.pokemon_daily_puzzles (
  game_mode text not null check (game_mode in ('DOKU','CONNECTIONS','DAILY_RED')),
  challenge_date date not null,
  puzzle_version integer not null default 1 check (puzzle_version > 0),
  seed text not null,
  puzzle jsonb not null check (jsonb_typeof(puzzle) = 'object'),
  source_version text,
  created_at timestamptz not null default now(),
  primary key (game_mode, challenge_date)
);
alter table public.pokemon_daily_puzzles enable row level security;
alter table public.pokemon_daily_puzzles force row level security;
revoke all on public.pokemon_daily_puzzles from anon, authenticated;
grant select on public.pokemon_daily_puzzles to authenticated;
drop policy if exists pokemon_daily_puzzles_read_approved on public.pokemon_daily_puzzles;
create policy pokemon_daily_puzzles_read_approved
  on public.pokemon_daily_puzzles for select to authenticated
  using (private.is_approved_user());

create table if not exists public.pokemon_user_rewards (
  user_id uuid not null references auth.users(id) on delete cascade,
  reward_key text not null,
  reward_kind text not null check (reward_kind in ('TITLE','BADGE','COSMETIC')),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, reward_key)
);
alter table public.pokemon_user_rewards enable row level security;
alter table public.pokemon_user_rewards force row level security;
revoke all on public.pokemon_user_rewards from anon, authenticated;
grant select on public.pokemon_user_rewards to authenticated;
drop policy if exists pokemon_user_rewards_read_own on public.pokemon_user_rewards;
create policy pokemon_user_rewards_read_own
  on public.pokemon_user_rewards for select to authenticated
  using (user_id = (select auth.uid()) and private.is_approved_user());

-- Enforce the agreed three-attempt daily limit in the database, not only in the UI.
create or replace function public.renqd_pokemon_record_daily_red_attempt(
  p_opponent text,
  p_result text,
  p_turns integer,
  p_survivors integer,
  p_fainted_pokemon jsonb default '[]'::jsonb,
  p_details jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_date date := (now() at time zone 'Europe/Rome')::date;
  v_count integer;
  v_attempt integer;
  v_official boolean;
  v_award jsonb := '{}'::jsonb;
  v_total bigint;
  v_streak integer;
begin
  if v_user is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode='42501';
  end if;
  if coalesce(trim(p_opponent),'') not in ('Rosso','Camilla','Rocco','Ash','Diantha','Camelia','Serena','Lucinda') then
    raise exception 'Avversario non valido' using errcode='22023';
  end if;
  if p_result not in ('win','loss','forfeit') then
    raise exception 'Risultato non valido' using errcode='22023';
  end if;
  if p_turns < 0 or p_survivors < 0 or p_survivors > 6 then
    raise exception 'Statistiche non valide' using errcode='22023';
  end if;

  select count(*) into v_count
  from public.pokemon_daily_red_attempts
  where user_id=v_user and challenge_date=v_date;
  if v_count >= 3 then
    raise exception 'Hai già utilizzato i tre tentativi giornalieri.' using errcode='22023';
  end if;

  v_attempt := v_count + 1;
  v_official := v_count = 0;
  insert into public.pokemon_daily_red_attempts(
    user_id,challenge_date,attempt_number,opponent,result,turns,survivors,
    fainted_pokemon,details,is_official
  )
  values(
    v_user,v_date,v_attempt,p_opponent,p_result,greatest(0,p_turns),p_survivors,
    coalesce(p_fainted_pokemon,'[]'::jsonb),coalesce(p_details,'{}'::jsonb),v_official
  );

  if v_official then
    v_award := public.renqd_pokemon_record_daily_result(
      'DAILY_RED',
      least(100,80+greatest(0,p_survivors)*3+case when p_result='win' then 10 else 0 end),
      true,
      coalesce(p_details,'{}'::jsonb)||jsonb_build_object(
        'result',case when p_result='win' then 'win' else 'loss' end,
        'opponent',p_opponent,
        'turns',p_turns,
        'survivors',p_survivors,
        'faintedPokemon',coalesce(p_fainted_pokemon,'[]'::jsonb)
      )
    );
  end if;

  select total_xp into v_total from public.pokemon_experience where user_id=v_user;
  select current_streak into v_streak from public.pokemon_player_streaks where user_id=v_user;
  return jsonb_build_object(
    'attempt_number',v_attempt,
    'is_official',v_official,
    'awarded_xp',coalesce((v_award->>'awarded_xp')::integer,0),
    'total_xp',coalesce(v_total,0),
    'current_streak',coalesce(v_streak,0),
    'level',least(100,1+greatest(0,floor((-96+sqrt(9216+16*coalesce(v_total,0)))/8)::integer)),
    'total_attempts',v_attempt,
    'remaining_attempts',greatest(0,3-v_attempt)
  );
end;
$function$;
