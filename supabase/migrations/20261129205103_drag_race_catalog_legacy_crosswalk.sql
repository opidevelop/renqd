begin;

create table if not exists public.drag_race_catalog_legacy_crosswalk (
  id uuid primary key default gen_random_uuid(),
  legacy_entity_type text not null check (legacy_entity_type in ('FRANCHISE','SEASON','QUEEN')),
  legacy_id text not null,
  legacy_label text not null,
  catalog_entity_id uuid,
  match_status text not null check (match_status in ('MATCHED','NEEDS_REVIEW','NO_MATCH')),
  match_method text not null,
  candidate_catalog_ids uuid[] not null default '{}',
  resolution text,
  metadata jsonb not null default '{}'::jsonb,
  resolved_by uuid references public.profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (legacy_entity_type, legacy_id)
);

create index if not exists drag_race_catalog_legacy_crosswalk_catalog_idx
  on public.drag_race_catalog_legacy_crosswalk(legacy_entity_type,catalog_entity_id)
  where catalog_entity_id is not null;
create index if not exists drag_race_catalog_legacy_crosswalk_review_idx
  on public.drag_race_catalog_legacy_crosswalk(match_status,legacy_entity_type);

alter table public.drag_race_catalog_legacy_crosswalk enable row level security;
alter table public.drag_race_catalog_legacy_crosswalk force row level security;
revoke all on public.drag_race_catalog_legacy_crosswalk from anon,authenticated;
grant select,insert,update on public.drag_race_catalog_legacy_crosswalk to authenticated;

create policy drag_race_catalog_legacy_crosswalk_staff_read
  on public.drag_race_catalog_legacy_crosswalk for select to authenticated
  using (private.is_approved_user() and private.is_moderation_staff());
create policy drag_race_catalog_legacy_crosswalk_owner_insert
  on public.drag_race_catalog_legacy_crosswalk for insert to authenticated
  with check (exists (
    select 1 from public.profiles p where p.id=(select auth.uid())
      and p.status='APPROVED' and p.role='OWNER'
  ));
create policy drag_race_catalog_legacy_crosswalk_owner_update
  on public.drag_race_catalog_legacy_crosswalk for update to authenticated
  using (exists (
    select 1 from public.profiles p where p.id=(select auth.uid())
      and p.status='APPROVED' and p.role='OWNER'
  ))
  with check (exists (
    select 1 from public.profiles p where p.id=(select auth.uid())
      and p.status='APPROVED' and p.role='OWNER'
  ));

-- The workbook uses a colon in the Spain All Stars label; the legacy franchise
-- uses the same title without the colon. Preserve the workbook label and record
-- the legacy code as a metadata alias rather than renaming either record.
update public.drag_race_catalog_franchises
set metadata = jsonb_set(
  jsonb_set(metadata,'{legacy_code}','"ESAS"'::jsonb,true),
  '{legacy_alias_name}','"Drag Race España All Stars"'::jsonb,true
)
where name='Drag Race España: All Stars'
  and metadata->>'legacy_code' is null;

update public.drag_race_catalog_seasons s
set metadata=jsonb_set(s.metadata,'{legacy_season_id}','"ESAS-S01"'::jsonb,true)
from public.drag_race_catalog_franchises f
where s.franchise_id=f.id
  and f.metadata->>'legacy_code'='ESAS'
  and s.season_number=1
  and s.metadata->>'legacy_season_id' is distinct from 'ESAS-S01';

insert into public.drag_race_catalog_legacy_crosswalk
  (legacy_entity_type,legacy_id,legacy_label,catalog_entity_id,match_status,match_method,metadata)
select 'FRANCHISE',l.code,l.name,c.id,'MATCHED','LEGACY_CODE',
  jsonb_build_object('catalog_name',c.name,'legacy_region',l.region)
from public.drag_race_franchises l
join public.drag_race_catalog_franchises c on c.metadata->>'legacy_code'=l.code
on conflict (legacy_entity_type,legacy_id) do nothing;

insert into public.drag_race_catalog_legacy_crosswalk
  (legacy_entity_type,legacy_id,legacy_label,catalog_entity_id,match_status,match_method,metadata)
select 'SEASON',l.id,l.name,c.id,'MATCHED','LEGACY_SEASON_ID',
  jsonb_build_object('franchise_code',l.franchise_code,'season_number',l.season_number)
from public.drag_race_seasons l
join public.drag_race_catalog_seasons c on c.metadata->>'legacy_season_id'=l.id
on conflict (legacy_entity_type,legacy_id) do nothing;

insert into public.drag_race_catalog_legacy_crosswalk
  (legacy_entity_type,legacy_id,legacy_label,catalog_entity_id,match_status,match_method,metadata)
select 'QUEEN',l.id,l.name,c.id,'MATCHED','NORMALIZED_NAME_EXACT',
  jsonb_build_object('legacy_normalized_name',lower(regexp_replace(btrim(l.name),'\s+',' ','g')))
from public.drag_race_queens l
join public.drag_race_catalog_queens c
  on c.normalized_name=lower(regexp_replace(btrim(l.name),'\s+',' ','g'))
on conflict (legacy_entity_type,legacy_id) do nothing;

insert into public.drag_race_catalog_legacy_crosswalk
  (legacy_entity_type,legacy_id,legacy_label,catalog_entity_id,match_status,match_method,metadata)
select 'QUEEN',l.id,l.name,null,'NEEDS_REVIEW','NO_EXACT_NORMALIZED_NAME',
  jsonb_build_object('legacy_normalized_name',lower(regexp_replace(btrim(l.name),'\s+',' ','g')),
    'note','No automatic identity merge: owner review required.')
from public.drag_race_queens l
where not exists (
  select 1 from public.drag_race_catalog_queens c
  where c.normalized_name=lower(regexp_replace(btrim(l.name),'\s+',' ','g'))
)
on conflict (legacy_entity_type,legacy_id) do nothing;

commit;
