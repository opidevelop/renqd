-- Rumix songs, versions, verses, private R2 references and archive snapshots.
create table if not exists public.drag_race_rumix_songs (
  id uuid primary key default gen_random_uuid(),
  song_code text not null unique,
  title text not null,
  version_label text not null default 'Versione 1',
  franchise_id uuid not null references public.drag_race_catalog_franchises(id) on delete restrict,
  season_id uuid not null references public.drag_race_catalog_seasons(id) on delete restrict,
  year integer not null check (year between 1900 and 2100),
  audio_object_key text,
  audio_filename text,
  audio_status text not null default 'DISABLED' check (audio_status in ('DISABLED','PENDING','AVAILABLE')),
  audio_authorized_at timestamptz,
  audio_authorized_by uuid references public.profiles(id) on delete set null,
  duration_seconds numeric(10,3),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint drag_race_rumix_song_code_format check (song_code ~ '^[A-Z0-9][A-Z0-9_-]{0,39}$'),
  constraint drag_race_rumix_song_audio_state check (
    (audio_status = 'AVAILABLE' and audio_object_key is not null and audio_authorized_at is not null)
    or audio_status <> 'AVAILABLE'
  )
);

create table if not exists public.drag_race_rumix_verses (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references public.drag_race_rumix_songs(id) on delete restrict,
  queen_id uuid not null references public.drag_race_catalog_queens(id) on delete restrict,
  start_seconds numeric(10,3) not null check (start_seconds >= 0),
  end_seconds numeric(10,3) not null check (end_seconds > start_seconds),
  lyrics text not null,
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists drag_race_rumix_verses_active_identity
  on public.drag_race_rumix_verses(song_id, queen_id, start_seconds, end_seconds)
  where deleted_at is null;
create index if not exists drag_race_rumix_songs_season_idx
  on public.drag_race_rumix_songs(season_id) where deleted_at is null;
create index if not exists drag_race_rumix_songs_franchise_idx
  on public.drag_race_rumix_songs(franchise_id) where deleted_at is null;
create index if not exists drag_race_rumix_songs_year_idx
  on public.drag_race_rumix_songs(year) where deleted_at is null;
create index if not exists drag_race_rumix_verses_song_idx
  on public.drag_race_rumix_verses(song_id) where deleted_at is null;
create index if not exists drag_race_rumix_verses_queen_idx
  on public.drag_race_rumix_verses(queen_id) where deleted_at is null;

create table if not exists public.drag_race_rumix_archives (
  id uuid primary key default gen_random_uuid(),
  ranking_id uuid not null unique references public.rankings(id) on delete cascade,
  kind text not null check (kind in ('VOTY','RUMIXES')),
  archive_year integer,
  title text not null,
  mode text not null,
  snapshot jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint drag_race_rumix_archive_year_check check (
    (kind = 'VOTY' and archive_year between 1900 and 2100) or (kind = 'RUMIXES' and archive_year is null)
  )
);
create index if not exists drag_race_rumix_archives_kind_year_idx
  on public.drag_race_rumix_archives(kind, archive_year desc, created_at desc)
  where is_visible = true;

create table if not exists public.drag_race_rumix_change_log (
  id bigint generated always as identity primary key,
  entity_type text not null check (entity_type in ('SONG','VERSE')),
  entity_id uuid not null,
  action text not null check (action in ('INSERT','UPDATE','SOFT_DELETE','AUDIO_UPLOAD','AUDIO_REPLACE')),
  actor_id uuid references public.profiles(id) on delete set null,
  previous_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists drag_race_rumix_change_log_entity_idx
  on public.drag_race_rumix_change_log(entity_type, entity_id, created_at desc);

alter table public.drag_race_rumix_songs enable row level security;
alter table public.drag_race_rumix_verses enable row level security;
alter table public.drag_race_rumix_archives enable row level security;
alter table public.drag_race_rumix_change_log enable row level security;

grant select, insert, update on public.drag_race_rumix_songs to authenticated;
grant select, insert, update on public.drag_race_rumix_verses to authenticated;
grant select on public.drag_race_rumix_archives to authenticated;
grant select on public.drag_race_rumix_change_log to authenticated;

drop policy if exists drag_race_rumix_songs_approved_read on public.drag_race_rumix_songs;
create policy drag_race_rumix_songs_approved_read on public.drag_race_rumix_songs
  for select to authenticated using (private.is_approved_user());
drop policy if exists drag_race_rumix_songs_owner_insert on public.drag_race_rumix_songs;
create policy drag_race_rumix_songs_owner_insert on public.drag_race_rumix_songs
  for insert to authenticated with check (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'APPROVED' and p.role = 'OWNER')
  );
drop policy if exists drag_race_rumix_songs_owner_update on public.drag_race_rumix_songs;
create policy drag_race_rumix_songs_owner_update on public.drag_race_rumix_songs
  for update to authenticated using (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'APPROVED' and p.role = 'OWNER')
  ) with check (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'APPROVED' and p.role = 'OWNER')
  );

drop policy if exists drag_race_rumix_verses_approved_read on public.drag_race_rumix_verses;
create policy drag_race_rumix_verses_approved_read on public.drag_race_rumix_verses
  for select to authenticated using (private.is_approved_user());
drop policy if exists drag_race_rumix_verses_staff_insert on public.drag_race_rumix_verses;
create policy drag_race_rumix_verses_staff_insert on public.drag_race_rumix_verses
  for insert to authenticated with check (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'APPROVED' and p.role in ('OWNER','ADMIN'))
  );
drop policy if exists drag_race_rumix_verses_owner_update on public.drag_race_rumix_verses;
create policy drag_race_rumix_verses_owner_update on public.drag_race_rumix_verses
  for update to authenticated using (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'APPROVED' and p.role = 'OWNER')
  ) with check (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'APPROVED' and p.role = 'OWNER')
  );

drop policy if exists drag_race_rumix_archives_approved_read on public.drag_race_rumix_archives;
create policy drag_race_rumix_archives_approved_read on public.drag_race_rumix_archives
  for select to authenticated using (private.is_approved_user() and is_visible);
drop policy if exists drag_race_rumix_change_log_owner_read on public.drag_race_rumix_change_log;
create policy drag_race_rumix_change_log_owner_read on public.drag_race_rumix_change_log
  for select to authenticated using (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'APPROVED' and p.role = 'OWNER')
  );

create or replace function private.log_drag_race_rumix_change()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog','public','private'
as $function$
declare
  v_entity_type text;
  v_action text;
begin
  v_entity_type := case when tg_table_name = 'drag_race_rumix_songs' then 'SONG' else 'VERSE' end;
  if tg_op = 'INSERT' then
    v_action := 'INSERT';
    insert into public.drag_race_rumix_change_log(entity_type,entity_id,action,actor_id,new_data)
    values (v_entity_type,new.id,v_action,auth.uid(),to_jsonb(new));
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if old.deleted_at is null and new.deleted_at is not null then
      v_action := 'SOFT_DELETE';
    elsif tg_table_name = 'drag_race_rumix_songs' and old.audio_object_key is distinct from new.audio_object_key then
      v_action := case when old.audio_object_key is null then 'AUDIO_UPLOAD' else 'AUDIO_REPLACE' end;
    else
      v_action := 'UPDATE';
    end if;
    insert into public.drag_race_rumix_change_log(entity_type,entity_id,action,actor_id,previous_data,new_data)
    values (v_entity_type,new.id,v_action,auth.uid(),to_jsonb(old),to_jsonb(new));
    return new;
  end if;
  return new;
end;
$function$;

drop trigger if exists drag_race_rumix_songs_audit on public.drag_race_rumix_songs;
create trigger drag_race_rumix_songs_audit after insert or update on public.drag_race_rumix_songs
for each row execute function private.log_drag_race_rumix_change();
drop trigger if exists drag_race_rumix_verses_audit on public.drag_race_rumix_verses;
create trigger drag_race_rumix_verses_audit after insert or update on public.drag_race_rumix_verses
for each row execute function private.log_drag_race_rumix_change();

create or replace function private.refresh_drag_race_rumix_archive(p_ranking_id uuid)
returns void
language plpgsql
security definer
set search_path = 'pg_catalog','public','private'
as $function$
declare
  v_ranking public.rankings%rowtype;
  v_kind text;
  v_year integer;
  v_snapshot jsonb;
begin
  select * into v_ranking from public.rankings where id = p_ranking_id;
  if not found then return; end if;
  v_kind := v_ranking.settings #>> '{rumix,kind}';
  if coalesce(v_kind,'') not in ('VOTY','RUMIXES') then return; end if;
  if v_ranking.status <> 'COMPLETED' or v_ranking.deleted_at is not null or v_ranking.hidden_at is not null then
    update public.drag_race_rumix_archives set is_visible = false, updated_at = now() where ranking_id = p_ranking_id;
    return;
  end if;
  v_year := nullif(v_ranking.settings #>> '{rumix,year}','')::integer;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',ri.id,
    'title',coalesce(ci.title,ri.title_snapshot),
    'description',ci.description,
    'rank_position',ri.rank_position,
    'tie_group_id',ri.tie_group_id,
    'score',ri.score,
    'tie_order',ri.tie_order,
    'previewUrl',ci.metadata->>'previewUrl'
  ) order by coalesce(ri.rank_position,ri.sort_order),ri.tie_order,ri.sort_order),'[]'::jsonb)
    into v_snapshot
    from public.ranking_items ri
    left join public.custom_items ci on ci.id = ri.custom_item_id
   where ri.ranking_id = p_ranking_id;
  insert into public.drag_race_rumix_archives(ranking_id,kind,archive_year,title,mode,snapshot,created_by,is_visible,updated_at)
  values (v_ranking.id,v_kind,v_year,v_ranking.title,v_ranking.mode,v_snapshot,v_ranking.user_id,true,now())
  on conflict (ranking_id) do update set
    kind = excluded.kind,
    archive_year = excluded.archive_year,
    title = excluded.title,
    mode = excluded.mode,
    snapshot = excluded.snapshot,
    is_visible = true,
    updated_at = now();
end;
$function$;

create or replace function private.sync_drag_race_rumix_archive_trigger()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog','public','private'
as $function$
declare
  v_ranking_id uuid;
begin
  if tg_table_name = 'rankings' then
    v_ranking_id := new.id;
  elsif tg_op = 'DELETE' then
    v_ranking_id := old.ranking_id;
  else
    v_ranking_id := new.ranking_id;
  end if;
  perform private.refresh_drag_race_rumix_archive(v_ranking_id);
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

drop trigger if exists drag_race_rumix_archive_ranking_sync on public.rankings;
create trigger drag_race_rumix_archive_ranking_sync
after update of status,title,settings,deleted_at,hidden_at on public.rankings
for each row execute function private.sync_drag_race_rumix_archive_trigger();

drop trigger if exists drag_race_rumix_archive_items_sync on public.ranking_items;
create trigger drag_race_rumix_archive_items_sync
after insert or update or delete on public.ranking_items
for each row execute function private.sync_drag_race_rumix_archive_trigger();

revoke all on function private.log_drag_race_rumix_change() from public, anon, authenticated;
revoke all on function private.refresh_drag_race_rumix_archive(uuid) from public, anon, authenticated;
revoke all on function private.sync_drag_race_rumix_archive_trigger() from public, anon, authenticated;


create table if not exists public.drag_race_rumix_banner_settings (
  singleton boolean primary key default true check (singleton = true),
  left_queen_id uuid references public.drag_race_catalog_queens(id) on delete set null,
  right_queen_id uuid references public.drag_race_catalog_queens(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.drag_race_rumix_banner_settings(singleton) values (true) on conflict (singleton) do nothing;
alter table public.drag_race_rumix_banner_settings enable row level security;
grant select, update on public.drag_race_rumix_banner_settings to authenticated;
drop policy if exists drag_race_rumix_banner_approved_read on public.drag_race_rumix_banner_settings;
create policy drag_race_rumix_banner_approved_read on public.drag_race_rumix_banner_settings
  for select to authenticated using (private.is_approved_user());
drop policy if exists drag_race_rumix_banner_owner_update on public.drag_race_rumix_banner_settings;
create policy drag_race_rumix_banner_owner_update on public.drag_race_rumix_banner_settings
  for update to authenticated using (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'APPROVED' and p.role = 'OWNER')
  ) with check (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'APPROVED' and p.role = 'OWNER')
  );
