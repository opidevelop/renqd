-- Native Pokémon daily games: persistence foundation.
-- All writes are reserved for trusted SECURITY DEFINER RPCs added with the game engines.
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

create table if not exists public.pokemon_daily_game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  game_mode text not null check (game_mode in ('DOKU','CONNECTIONS','DAILY_RED')),
  session_kind text not null default 'DAILY' check (session_kind in ('DAILY','TRAINING')),
  challenge_date date not null,
  state jsonb not null default '{}'::jsonb check (jsonb_typeof(state) = 'object'),
  status text not null default 'IN_PROGRESS' check (status in ('IN_PROGRESS','WON','LOST','ABANDONED')),
  attempts_used smallint not null default 0 check (attempts_used >= 0),
  mistakes smallint not null default 0 check (mistakes >= 0),
  hints_used smallint not null default 0 check (hints_used >= 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists pokemon_daily_game_sessions_owner_idx
  on public.pokemon_daily_game_sessions(user_id, game_mode, challenge_date desc);
alter table public.pokemon_daily_game_sessions enable row level security;
alter table public.pokemon_daily_game_sessions force row level security;
revoke all on public.pokemon_daily_game_sessions from anon, authenticated;
grant select on public.pokemon_daily_game_sessions to authenticated;
drop policy if exists pokemon_daily_game_sessions_read_own on public.pokemon_daily_game_sessions;
create policy pokemon_daily_game_sessions_read_own
  on public.pokemon_daily_game_sessions for select to authenticated
  using (user_id = (select auth.uid()) and private.is_approved_user());

create table if not exists public.pokemon_daily_game_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  game_mode text not null check (game_mode in ('DOKU','CONNECTIONS','DAILY_RED')),
  challenge_date date not null,
  outcome text not null check (outcome in ('WON','LOST')),
  exp_awarded smallint not null default 0 check (exp_awarded between 0 and 100),
  mistakes smallint not null default 0 check (mistakes >= 0),
  hints_used smallint not null default 0 check (hints_used >= 0),
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  result jsonb not null default '{}'::jsonb check (jsonb_typeof(result) = 'object'),
  created_at timestamptz not null default now(),
  constraint pokemon_daily_game_results_one_official unique (user_id, game_mode, challenge_date)
);

create index if not exists pokemon_daily_game_results_leaderboard_idx
  on public.pokemon_daily_game_results(game_mode, challenge_date desc, outcome, exp_awarded desc);
alter table public.pokemon_daily_game_results enable row level security;
alter table public.pokemon_daily_game_results force row level security;
revoke all on public.pokemon_daily_game_results from anon, authenticated;
grant select on public.pokemon_daily_game_results to authenticated;
drop policy if exists pokemon_daily_game_results_read_own on public.pokemon_daily_game_results;
create policy pokemon_daily_game_results_read_own
  on public.pokemon_daily_game_results for select to authenticated
  using (user_id = (select auth.uid()) and private.is_approved_user());

create table if not exists public.pokemon_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  total_exp bigint not null default 0 check (total_exp >= 0),
  level smallint not null default 1 check (level between 1 and 100),
  current_streak integer not null default 0 check (current_streak >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  last_qualifying_date date,
  updated_at timestamptz not null default now()
);

alter table public.pokemon_progress enable row level security;
alter table public.pokemon_progress force row level security;
revoke all on public.pokemon_progress from anon, authenticated;
grant select on public.pokemon_progress to authenticated;
drop policy if exists pokemon_progress_read_own on public.pokemon_progress;
create policy pokemon_progress_read_own
  on public.pokemon_progress for select to authenticated
  using (user_id = (select auth.uid()) and private.is_approved_user());

create table if not exists public.pokemon_streak_protection (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  consumed_at timestamptz not null default now(),
  reason text not null check (reason in ('MISSED_DAY','LOSS')),
  primary key (user_id, week_start)
);

alter table public.pokemon_streak_protection enable row level security;
alter table public.pokemon_streak_protection force row level security;
revoke all on public.pokemon_streak_protection from anon, authenticated;
grant select on public.pokemon_streak_protection to authenticated;
drop policy if exists pokemon_streak_protection_read_own on public.pokemon_streak_protection;
create policy pokemon_streak_protection_read_own
  on public.pokemon_streak_protection for select to authenticated
  using (user_id = (select auth.uid()) and private.is_approved_user());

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
