create table if not exists public.drag_race_lipsync_source_cache (
  season_id uuid primary key references public.drag_race_catalog_seasons(id) on delete cascade,
  rows jsonb not null default '[]'::jsonb,
  source_url text not null,
  source_revision text,
  fetched_at timestamptz not null default now()
);

create index if not exists drag_race_lipsync_source_cache_fetched_at_idx
  on public.drag_race_lipsync_source_cache (fetched_at desc);

alter table public.drag_race_lipsync_source_cache enable row level security;
revoke all on public.drag_race_lipsync_source_cache from anon, authenticated;
grant select, insert, update, delete on public.drag_race_lipsync_source_cache to service_role;
