begin;
create table if not exists public.drag_race_catalog_franchises (
 id uuid primary key default gen_random_uuid(), name text not null, normalized_name text not null unique,
 image_url text, country_code text, country_name text, flag_emoji text,
 usage_count integer not null default 0 check (usage_count>=0), sort_order integer not null default 0,
 metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint drag_race_catalog_franchises_country_code_check check(country_code is null or country_code ~ '^[A-Z]{2}$')
);
create table if not exists public.drag_race_catalog_queens (
 id uuid primary key default gen_random_uuid(), name text not null, normalized_name text not null,
 aliases text[] not null default '{}', image_url text, image_source_url text, image_license text,
 metadata jsonb not null default '{}'::jsonb, identity_status text not null default 'NEEDS_REVIEW' check(identity_status in ('NEEDS_REVIEW','VERIFIED','MERGED')),
 merged_into_id uuid references public.drag_race_catalog_queens(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint drag_race_catalog_queens_merge_check check((identity_status='MERGED' and merged_into_id is not null) or (identity_status<>'MERGED' and merged_into_id is null))
);
create index if not exists drag_race_catalog_queens_normalized_name_idx on public.drag_race_catalog_queens(normalized_name);
create index if not exists drag_race_catalog_queens_aliases_idx on public.drag_race_catalog_queens using gin(aliases);
create table if not exists public.drag_race_catalog_seasons (
 id uuid primary key default gen_random_uuid(), franchise_id uuid not null references public.drag_race_catalog_franchises(id) on delete restrict,
 season_number integer not null check(season_number>0), name text not null, poster_url text, year integer,
 metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(franchise_id,season_number)
);
create table if not exists public.drag_race_catalog_participations (
 id uuid primary key default gen_random_uuid(), queen_id uuid not null references public.drag_race_catalog_queens(id) on delete restrict,
 season_id uuid not null references public.drag_race_catalog_seasons(id) on delete restrict,
 final_placement text, source_row_number integer, metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(queen_id,season_id), constraint drag_race_catalog_participations_source_row_check check(source_row_number is null or source_row_number>1)
);
create index if not exists drag_race_catalog_participations_season_idx on public.drag_race_catalog_participations(season_id);
create index if not exists drag_race_catalog_participations_queen_idx on public.drag_race_catalog_participations(queen_id);
create table if not exists public.drag_race_catalog_sync_runs (
 id uuid primary key default gen_random_uuid(), idempotency_key text not null unique, file_name text not null,
 file_checksum text not null, source_version text not null, status text not null default 'PENDING'
 check(status in ('PENDING','VALIDATING','NEEDS_REVIEW','APPLYING','SUCCEEDED','FAILED','PARTIAL')),
 franchise_count integer not null default 0, season_count integer not null default 0, queen_count integer not null default 0,
 participation_count integer not null default 0, duplicate_count integer not null default 0, error_count integer not null default 0,
 error_details jsonb not null default '[]'::jsonb, actor_id uuid references public.profiles(id) on delete set null,
 started_at timestamptz not null default now(), completed_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.drag_race_catalog_import_rows (
 id uuid primary key default gen_random_uuid(), sync_run_id uuid not null references public.drag_race_catalog_sync_runs(id) on delete cascade,
 sheet_name text not null check(sheet_name in ('Catalogo','Poster','Franchise')), row_number integer not null check(row_number>1),
 raw_data jsonb not null, normalized_key text, status text not null default 'PENDING'
 check(status in ('PENDING','VALID','DUPLICATE','INVALID','APPLIED','SKIPPED')),
 validation_errors jsonb not null default '[]'::jsonb, resolved_entity_ids jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), unique(sync_run_id,sheet_name,row_number)
);
create index if not exists drag_race_catalog_import_rows_status_idx on public.drag_race_catalog_import_rows(sync_run_id,status);
create table if not exists public.drag_race_catalog_duplicate_reviews (
 id uuid primary key default gen_random_uuid(), sync_run_id uuid not null references public.drag_race_catalog_sync_runs(id) on delete cascade,
 entity_type text not null check(entity_type in ('FRANCHISE','QUEEN','SEASON','PARTICIPATION')),
 candidate_key text not null, records jsonb not null, status text not null default 'OPEN' check(status in ('OPEN','RESOLVED','IGNORED')),
 resolution text, resolved_entity_id uuid, resolved_by uuid references public.profiles(id) on delete set null,
 resolved_at timestamptz, created_at timestamptz not null default now()
);
create index if not exists drag_race_catalog_duplicate_reviews_open_idx on public.drag_race_catalog_duplicate_reviews(status,created_at);
create table if not exists public.drag_race_catalog_change_log (
 id uuid primary key default gen_random_uuid(), entity_type text not null check(entity_type in ('FRANCHISE','QUEEN','SEASON','PARTICIPATION')),
 entity_id uuid not null, field_name text not null, previous_value jsonb, new_value jsonb,
 actor_id uuid references public.profiles(id) on delete set null, reason text,
 sync_run_id uuid references public.drag_race_catalog_sync_runs(id) on delete set null, created_at timestamptz not null default now()
);
create index if not exists drag_race_catalog_change_log_entity_idx on public.drag_race_catalog_change_log(entity_type,entity_id,created_at desc);
create table if not exists public.drag_race_catalog_workbooks (
 id uuid primary key default gen_random_uuid(), version text not null unique, file_name text not null,
 storage_path text not null, file_checksum text not null,
 sync_run_id uuid references public.drag_race_catalog_sync_runs(id) on delete set null,
 uploaded_by uuid references public.profiles(id) on delete set null, created_at timestamptz not null default now()
);
alter table public.drag_race_catalog_franchises enable row level security;
alter table public.drag_race_catalog_queens enable row level security;
alter table public.drag_race_catalog_seasons enable row level security;
alter table public.drag_race_catalog_participations enable row level security;
alter table public.drag_race_catalog_sync_runs enable row level security;
alter table public.drag_race_catalog_import_rows enable row level security;
alter table public.drag_race_catalog_duplicate_reviews enable row level security;
alter table public.drag_race_catalog_change_log enable row level security;
alter table public.drag_race_catalog_workbooks enable row level security;
create policy drag_race_catalog_franchises_approved_read on public.drag_race_catalog_franchises for select to authenticated using(private.is_approved_user());
create policy drag_race_catalog_queens_approved_read on public.drag_race_catalog_queens for select to authenticated using(private.is_approved_user());
create policy drag_race_catalog_seasons_approved_read on public.drag_race_catalog_seasons for select to authenticated using(private.is_approved_user());
create policy drag_race_catalog_participations_approved_read on public.drag_race_catalog_participations for select to authenticated using(private.is_approved_user());
create policy drag_race_catalog_sync_runs_staff_read on public.drag_race_catalog_sync_runs for select to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.status='APPROVED' and p.role in ('OWNER','ADMIN')));
create policy drag_race_catalog_import_rows_staff_read on public.drag_race_catalog_import_rows for select to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.status='APPROVED' and p.role in ('OWNER','ADMIN')));
create policy drag_race_catalog_duplicate_reviews_staff_read on public.drag_race_catalog_duplicate_reviews for select to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.status='APPROVED' and p.role in ('OWNER','ADMIN')));
create policy drag_race_catalog_change_log_owner_read on public.drag_race_catalog_change_log for select to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.status='APPROVED' and p.role='OWNER'));
create policy drag_race_catalog_workbooks_owner_read on public.drag_race_catalog_workbooks for select to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.status='APPROVED' and p.role='OWNER'));
comment on table public.drag_race_catalog_franchises is 'Normalized Excel-managed Drag Race catalog v2.';
comment on table public.drag_race_catalog_queens is 'Persistent Queen identities independent of season appearances.';
comment on table public.drag_race_catalog_seasons is 'Franchise seasons and official posters.';
comment on table public.drag_race_catalog_participations is 'Queen-to-season appearances and final placement.';
comment on table public.drag_race_catalog_change_log is 'Append-only audit trail for catalog corrections.';
comment on table public.drag_race_catalog_sync_runs is 'Idempotent Excel-to-Supabase synchronization attempts.';
