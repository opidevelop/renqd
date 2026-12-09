create or replace function public.renqd_pokemon_record_daily_result(
  p_game_mode text,
  p_score integer,
  p_completed boolean,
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
  v_week date := date_trunc('week',now() at time zone 'Europe/Rome')::date;
  v_score integer := greatest(0,least(100,coalesce(p_score,0)));
  v_xp integer;
  v_inserted integer := 0;
  v_total bigint;
  v_streak integer;
  v_level integer;
  v_daily_completed integer;
  v_won boolean := false;
begin
  if v_user is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode='42501';
  end if;
  if p_game_mode not in ('DOKU','CONNECTIONS','DAILY_RED') then
    raise exception 'Modalità non valida' using errcode='22023';
  end if;
  if p_details is null or jsonb_typeof(p_details) <> 'object' then
    raise exception 'Dettagli risultato non validi' using errcode='22023';
  end if;
  if p_game_mode='DOKU' then
    v_won := coalesce((p_details->>'correct')::integer,0) >= 9;
  elsif p_game_mode='CONNECTIONS' then
    v_won := coalesce((p_details->>'groups')::integer,0) >= 4
      and coalesce(p_details->>'won','false')='true';
  else
    v_won := coalesce(p_details->>'result','')='win';
  end if;

  if p_game_mode='DAILY_RED' then
    v_xp := case when coalesce(p_completed,false) then greatest(80,v_score) else 0 end;
  else
    if not v_won then v_score := 0; end if;
    v_xp := case when v_won then greatest(80,v_score) else 0 end;
  end if;
  v_xp := least(100,v_xp);

  insert into public.pokemon_daily_game_results(user_id,game_mode,challenge_date,score,completed,details,awarded_xp)
  values(v_user,p_game_mode,v_date,v_score,coalesce(p_completed,false),p_details||jsonb_build_object('won',v_won),v_xp)
  on conflict(user_id,game_mode,challenge_date) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted=1 then
    insert into public.pokemon_experience(user_id,total_xp) values(v_user,v_xp)
    on conflict(user_id) do update set total_xp=public.pokemon_experience.total_xp+excluded.total_xp,updated_at=now();

    if coalesce(p_completed,false) then
      insert into public.pokemon_daily_completions(user_id,game_mode,challenge_date,completed_at)
      values(v_user,p_game_mode,v_date,now())
      on conflict(user_id,game_mode,challenge_date) do update set completed_at=excluded.completed_at;

      if not v_won then
        update public.pokemon_player_streaks
        set protection_week=case when last_played_date=v_date-1 then v_week else protection_week end,
            protection_date=case when last_played_date=v_date-1 then v_date else protection_date end,
            updated_at=now()
        where user_id=v_user and (
          last_played_date=v_date
          or (last_played_date=v_date-1 and (protection_week is null or protection_week<v_week))
        );
        if not found then
          insert into public.pokemon_player_streaks(user_id,current_streak,longest_streak,last_played_date)
          values(v_user,0,0,v_date)
          on conflict(user_id) do update set current_streak=0,last_played_date=v_date,updated_at=now();
        end if;
      else
        insert into public.pokemon_player_streaks(user_id,current_streak,longest_streak,last_played_date)
        values(v_user,1,1,v_date)
        on conflict(user_id) do update set
          current_streak=case
            when public.pokemon_player_streaks.last_played_date=v_date then public.pokemon_player_streaks.current_streak
            when public.pokemon_player_streaks.last_played_date=v_date-1 then public.pokemon_player_streaks.current_streak+1
            when public.pokemon_player_streaks.last_played_date=v_date-2
              and (public.pokemon_player_streaks.protection_week is null or public.pokemon_player_streaks.protection_week<v_week)
              then public.pokemon_player_streaks.current_streak
            else 1 end,
          longest_streak=greatest(public.pokemon_player_streaks.longest_streak,
            case
              when public.pokemon_player_streaks.last_played_date=v_date then public.pokemon_player_streaks.current_streak
              when public.pokemon_player_streaks.last_played_date=v_date-1 then public.pokemon_player_streaks.current_streak+1
              when public.pokemon_player_streaks.last_played_date=v_date-2
                and (public.pokemon_player_streaks.protection_week is null or public.pokemon_player_streaks.protection_week<v_week)
                then public.pokemon_player_streaks.current_streak
              else 1 end),
          protection_week=case
            when public.pokemon_player_streaks.last_played_date=v_date-2
              and (public.pokemon_player_streaks.protection_week is null or public.pokemon_player_streaks.protection_week<v_week)
              then v_week else public.pokemon_player_streaks.protection_week end,
          protection_date=case
            when public.pokemon_player_streaks.last_played_date=v_date-2
              and (public.pokemon_player_streaks.protection_week is null or public.pokemon_player_streaks.protection_week<v_week)
              then v_date-1 else public.pokemon_player_streaks.protection_date end,
          last_played_date=v_date,updated_at=now();
      end if;
    end if;
  end if;

  select total_xp into v_total from public.pokemon_experience where user_id=v_user;
  select current_streak into v_streak from public.pokemon_player_streaks where user_id=v_user;
  v_level:=least(100,1+greatest(0,floor((-96+sqrt(9216+16*coalesce(v_total,0)))/8)::integer));

  if v_level>=5 then insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'title-allenatore-esordiente','TITLE') on conflict do nothing; end if;
  if v_level>=10 then
    insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'title-capopalestra','TITLE') on conflict do nothing;
    insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'cosmetic-pikachu-compagno','COSMETIC') on conflict do nothing;
  end if;
  if v_level>=25 then
    insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'title-superquattro','TITLE') on conflict do nothing;
    insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'cosmetic-eevee-aura','COSMETIC') on conflict do nothing;
  end if;
  if v_level>=50 then
    insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'title-campione','TITLE') on conflict do nothing;
    insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'cosmetic-charizard-aura','COSMETIC') on conflict do nothing;
  end if;
  if v_level>=100 then insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'title-maestro-pokemon','TITLE') on conflict do nothing; end if;
  if v_won and (select count(*) from public.pokemon_daily_game_results r where r.user_id=v_user and coalesce(r.details->>'won','false')='true')=1 then
    insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'badge-prima-vittoria','BADGE') on conflict do nothing;
  end if;
  if coalesce(v_streak,0)>=7 then insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'badge-streak-7-giorni','BADGE') on conflict do nothing; end if;
  if coalesce(v_streak,0)>=30 then insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'badge-streak-30-giorni','BADGE') on conflict do nothing; end if;
  select count(*) into v_daily_completed from public.pokemon_daily_completions where user_id=v_user and challenge_date=v_date;
  if v_daily_completed>=3 then insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind) values(v_user,'badge-tripletta-giornaliera','BADGE') on conflict do nothing; end if;

  return jsonb_build_object('saved',v_inserted=1,'won',v_won,
    'awarded_xp',case when v_inserted=1 then v_xp else 0 end,
    'total_xp',coalesce(v_total,0),'current_streak',coalesce(v_streak,0),'level',v_level);
end;
$function$;
