begin;
alter table public.drag_race_catalog_participations
  add column if not exists image_url text,
  add column if not exists image_source_url text;
create unique index if not exists drag_race_catalog_queens_normalized_name_uidx
  on public.drag_race_catalog_queens(normalized_name);

create or replace function public.drag_race_apply_catalog_import(p_sync_run_id uuid)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare
  v_run public.drag_race_catalog_sync_runs%rowtype;
  v_franchises integer; v_seasons integer; v_queens integer; v_participations integer;
  v_rows integer; v_reviews integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p where p.id=(select auth.uid())
      and p.status='APPROVED' and p.role='OWNER'
  ) then raise exception 'Operazione riservata a OWNER approvato' using errcode='42501'; end if;

  select * into v_run from public.drag_race_catalog_sync_runs where id=p_sync_run_id for update;
  if not found then raise exception 'Importazione non trovata'; end if;
  if v_run.status='SUCCEEDED' then
    return jsonb_build_object('ok',true,'alreadyApplied',true,'franchises',v_run.franchise_count,
      'seasons',v_run.season_count,'queens',v_run.queen_count,'participations',v_run.participation_count);
  end if;
  if v_run.status<>'NEEDS_REVIEW' then raise exception 'Importazione non pronta: stato %',v_run.status; end if;

  select count(*) into v_reviews from public.drag_race_catalog_duplicate_reviews
    where sync_run_id=p_sync_run_id and status<>'RESOLVED';
  if v_reviews>0 then raise exception 'Restano % revisioni da completare',v_reviews; end if;
  select count(*) into v_rows from public.drag_race_catalog_import_rows
    where sync_run_id=p_sync_run_id and status='INVALID';
  if v_rows>0 then raise exception 'Il workbook contiene % righe non valide',v_rows; end if;
  select count(*) into v_rows from public.drag_race_catalog_import_rows where sync_run_id=p_sync_run_id;
  if v_rows<>1152 then raise exception 'Conteggio righe inatteso: % (attese 1152)',v_rows; end if;
  if exists(select 1 from public.drag_race_catalog_franchises)
    or exists(select 1 from public.drag_race_catalog_queens)
    or exists(select 1 from public.drag_race_catalog_seasons)
    or exists(select 1 from public.drag_race_catalog_participations) then
    raise exception 'Il catalogo v2 contiene già dati: import iniziale interrotto per evitare sovrascritture';
  end if;
  if exists(select 1 from public.drag_race_catalog_import_rows where sync_run_id=p_sync_run_id
    and nullif(btrim(raw_data->>'Immagine'),'') is null) then
    raise exception 'Una o più righe non hanno un URL immagine';
  end if;

  update public.drag_race_catalog_sync_runs set status='APPLYING' where id=p_sync_run_id;

  insert into public.drag_race_catalog_franchises
    (name,normalized_name,image_url,country_code,country_name,flag_emoji,sort_order,metadata)
  with c as (
    select distinct on (lower(regexp_replace(btrim(raw_data->>'Franchise'),'\s+',' ','g')))
      btrim(raw_data->>'Franchise') name,
      lower(regexp_replace(btrim(raw_data->>'Franchise'),'\s+',' ','g')) normalized_name
    from public.drag_race_catalog_import_rows where sync_run_id=p_sync_run_id and sheet_name='Catalogo'
    order by lower(regexp_replace(btrim(raw_data->>'Franchise'),'\s+',' ','g')),row_number
  ), fi as (
    select case
      when raw_data->>'Franchise'='RuPaul''s Drag Race' then 'rupaul''s drag race us'
      when raw_data->>'Franchise'='Drag Race Mexìco' then 'drag race méxico'
      else lower(regexp_replace(btrim(raw_data->>'Franchise'),'\s+',' ','g')) end normalized_name,
      raw_data->>'Immagine' image_url, raw_data->>'_originalImageUrl' source_url
    from public.drag_race_catalog_import_rows where sync_run_id=p_sync_run_id and sheet_name='Franchise'
  )
  select c.name,c.normalized_name,fi.image_url,
    case
      when c.normalized_name in ('rupaul''s drag race us','rupaul''s drag race all stars') then 'US'
      when c.normalized_name like 'canada''s drag race%' then 'CA'
      when c.normalized_name like 'drag race méxico%' then 'MX'
      when c.normalized_name='drag race brasil' then 'BR'
      when c.normalized_name='drag race thailand' then 'TH'
      when c.normalized_name like 'drag race philippines%' then 'PH'
      when c.normalized_name='drag race germany' then 'DE'
      when c.normalized_name='drag race sverige' then 'SE'
      when c.normalized_name='drag race belgique' then 'BE'
      when c.normalized_name='drag race italia' then 'IT'
      when c.normalized_name like 'drag race france%' then 'FR'
      when c.normalized_name like 'drag race españa%' then 'ES'
      when c.normalized_name='drag race holland' then 'NL'
      when c.normalized_name='rupaul''s drag race uk' then 'GB'
      when c.normalized_name='drag race down under' then 'AU' else null end,
    case
      when c.normalized_name in ('rupaul''s drag race us','rupaul''s drag race all stars') then 'United States'
      when c.normalized_name like 'canada''s drag race%' then 'Canada'
      when c.normalized_name like 'drag race méxico%' then 'Mexico'
      when c.normalized_name='drag race brasil' then 'Brazil'
      when c.normalized_name='drag race thailand' then 'Thailand'
      when c.normalized_name like 'drag race philippines%' then 'Philippines'
      when c.normalized_name='drag race germany' then 'Germany'
      when c.normalized_name='drag race sverige' then 'Sweden'
      when c.normalized_name='drag race belgique' then 'Belgium'
      when c.normalized_name='drag race italia' then 'Italy'
      when c.normalized_name like 'drag race france%' then 'France'
      when c.normalized_name like 'drag race españa%' then 'Spain'
      when c.normalized_name='drag race holland' then 'Netherlands'
      when c.normalized_name='rupaul''s drag race uk' then 'United Kingdom'
      when c.normalized_name='drag race down under' then 'Australia & New Zealand'
      else 'International' end,
    case
      when c.normalized_name in ('rupaul''s drag race us','rupaul''s drag race all stars') then '🇺🇸'
      when c.normalized_name like 'canada''s drag race%' then '🇨🇦'
      when c.normalized_name like 'drag race méxico%' then '🇲🇽'
      when c.normalized_name='drag race brasil' then '🇧🇷'
      when c.normalized_name='drag race thailand' then '🇹🇭'
      when c.normalized_name like 'drag race philippines%' then '🇵🇭'
      when c.normalized_name='drag race germany' then '🇩🇪'
      when c.normalized_name='drag race sverige' then '🇸🇪'
      when c.normalized_name='drag race belgique' then '🇧🇪'
      when c.normalized_name='drag race italia' then '🇮🇹'
      when c.normalized_name like 'drag race france%' then '🇫🇷'
      when c.normalized_name like 'drag race españa%' then '🇪🇸'
      when c.normalized_name='drag race holland' then '🇳🇱'
      when c.normalized_name='rupaul''s drag race uk' then '🇬🇧'
      when c.normalized_name='drag race down under' then '🇦🇺🇳🇿' else '🌍' end,
    row_number() over(order by c.normalized_name),
    jsonb_build_object('source','owner_workbook','source_version',v_run.source_version,
      'image_source_url',fi.source_url,'image_license_status','UNVERIFIED',
      'legacy_code',case c.normalized_name
        when 'rupaul''s drag race us' then 'US' when 'rupaul''s drag race all stars' then 'AS'
        when 'rupaul''s drag race uk' then 'UK' when 'rupaul''s drag race uk vs the world' then 'UKVTW'
        when 'drag race germany' then 'DE' when 'drag race france' then 'FR'
        when 'drag race holland' then 'NL' when 'drag race belgique' then 'BE'
        when 'drag race sverige' then 'SE' when 'drag race españa' then 'ES'
        when 'drag race españa all stars' then 'ESAS' when 'rupaul''s drag race global all stars' then 'GAS'
        when 'canada''s drag race' then 'CA' when 'canada''s drag race: canada vs the world' then 'CVTW'
        when 'canada''s drag race: all stars' then 'CAS' when 'drag race down under' then 'DU'
        when 'drag race thailand' then 'TH' when 'drag race philippines' then 'PH'
        when 'drag race philippines: slaysian royale' then 'PHSR' when 'drag race italia' then 'IT'
        when 'drag race brasil' then 'BR' when 'drag race méxico' then 'MX'
        when 'drag race france all stars' then 'FRAS' when 'drag race down under vs the world' then 'DUVTW'
        when 'drag race méxico: latina royale' then 'MXLR' else null end)
  from c left join fi on fi.normalized_name=c.normalized_name;

  get diagnostics v_franchises=row_count;
  if v_franchises<>25 then raise exception 'Numero franchise inatteso: % (attese 25)',v_franchises; end if;

  insert into public.drag_race_catalog_seasons(franchise_id,season_number,name,poster_url,metadata)
  select f.id,(p.raw_data->>'Stagione')::integer,
    f.name || case when f.normalized_name like '% drag race uk%' then ' · Series ' else ' · Season ' end || (p.raw_data->>'Stagione'),
    p.raw_data->>'Immagine',
    jsonb_build_object('source','owner_workbook','source_version',v_run.source_version,'source_row',p.row_number,
      'image_source_url',p.raw_data->>'_originalImageUrl','image_license_status','UNVERIFIED',
      'legacy_season_id',coalesce(f.metadata->>'legacy_code','')||'-S'||lpad(p.raw_data->>'Stagione',2,'0'))
  from public.drag_race_catalog_import_rows p
  join public.drag_race_catalog_franchises f on f.normalized_name=case
    when lower(btrim(p.raw_data->>'Franchise'))='rupaul''s drag race' then 'rupaul''s drag race us'
    when lower(btrim(p.raw_data->>'Franchise'))='drag race mexìco' then 'drag race méxico'
    else lower(regexp_replace(btrim(p.raw_data->>'Franchise'),'\s+',' ','g')) end
  where p.sync_run_id=p_sync_run_id and p.sheet_name='Poster';
  get diagnostics v_seasons=row_count;
  if v_seasons<>90 then raise exception 'Numero stagioni inatteso: % (attese 90)',v_seasons; end if;

  insert into public.drag_race_catalog_queens(name,normalized_name,image_url,image_source_url,image_license,identity_status,metadata)
  select q.name,q.normalized_name,q.image_url,q.source_url,'UNVERIFIED_SOURCE_WORKBOOK','VERIFIED',
    jsonb_build_object('source','owner_workbook','source_version',v_run.source_version,'image_license_status','UNVERIFIED')
  from (
    select distinct on (lower(regexp_replace(btrim(raw_data->>'Nome queen'),'\s+',' ','g')))
      btrim(raw_data->>'Nome queen') name,
      lower(regexp_replace(btrim(raw_data->>'Nome queen'),'\s+',' ','g')) normalized_name,
      raw_data->>'Immagine' image_url,raw_data->>'_originalImageUrl' source_url
    from public.drag_race_catalog_import_rows
    where sync_run_id=p_sync_run_id and sheet_name='Catalogo'
    order by lower(regexp_replace(btrim(raw_data->>'Nome queen'),'\s+',' ','g')),row_number
  ) q;
  get diagnostics v_queens=row_count;
  if v_queens<>797 then raise exception 'Numero Queen inatteso: % (attese 797)',v_queens; end if;

  insert into public.drag_race_catalog_participations(queen_id,season_id,final_placement,source_row_number,image_url,image_source_url,metadata)
  select q.id,s.id,nullif(btrim(c.raw_data->>'Placement finale'),''),c.row_number,
    c.raw_data->>'Immagine',c.raw_data->>'_originalImageUrl',
    jsonb_build_object('source','owner_workbook','source_version',v_run.source_version,'image_license_status','UNVERIFIED')
  from public.drag_race_catalog_import_rows c
  join public.drag_race_catalog_queens q on q.normalized_name=lower(regexp_replace(btrim(c.raw_data->>'Nome queen'),'\s+',' ','g'))
  join public.drag_race_catalog_franchises f on f.normalized_name=case
    when lower(btrim(c.raw_data->>'Franchise'))='rupaul''s drag race' then 'rupaul''s drag race us'
    when lower(btrim(c.raw_data->>'Franchise'))='drag race mexìco' then 'drag race méxico'
    else lower(regexp_replace(btrim(c.raw_data->>'Franchise'),'\s+',' ','g')) end
  join public.drag_race_catalog_seasons s on s.franchise_id=f.id and s.season_number=(c.raw_data->>'Stagione')::integer
  where c.sync_run_id=p_sync_run_id and c.sheet_name='Catalogo';
  get diagnostics v_participations=row_count;
  if v_participations<>1037 then raise exception 'Numero partecipazioni inatteso: % (attese 1037)',v_participations; end if;

  update public.drag_race_catalog_import_rows r set status='APPLIED',
    resolved_entity_ids=jsonb_build_object('franchise_id',f.id)
  from public.drag_race_catalog_franchises f
  where r.sync_run_id=p_sync_run_id and r.sheet_name='Franchise'
    and f.normalized_name=case
      when lower(btrim(r.raw_data->>'Franchise'))='rupaul''s drag race' then 'rupaul''s drag race us'
      when lower(btrim(r.raw_data->>'Franchise'))='drag race mexìco' then 'drag race méxico'
      else lower(regexp_replace(btrim(r.raw_data->>'Franchise'),'\s+',' ','g')) end;

  update public.drag_race_catalog_import_rows r set status='APPLIED',
    resolved_entity_ids=jsonb_build_object('franchise_id',f.id,'season_id',s.id)
  from public.drag_race_catalog_franchises f
  join public.drag_race_catalog_seasons s on s.franchise_id=f.id
  where r.sync_run_id=p_sync_run_id and r.sheet_name='Poster'
    and f.normalized_name=case
      when lower(btrim(r.raw_data->>'Franchise'))='rupaul''s drag race' then 'rupaul''s drag race us'
      when lower(btrim(r.raw_data->>'Franchise'))='drag race mexìco' then 'drag race méxico'
      else lower(regexp_replace(btrim(r.raw_data->>'Franchise'),'\s+',' ','g')) end
    and s.season_number=(r.raw_data->>'Stagione')::integer;

  update public.drag_race_catalog_import_rows r set status='APPLIED',
    resolved_entity_ids=jsonb_build_object('franchise_id',f.id,'season_id',s.id,'queen_id',q.id,'participation_id',p.id)
  from public.drag_race_catalog_franchises f
  join public.drag_race_catalog_seasons s on s.franchise_id=f.id
  join public.drag_race_catalog_queens q on true
  join public.drag_race_catalog_participations p on p.queen_id=q.id and p.season_id=s.id
  where r.sync_run_id=p_sync_run_id and r.sheet_name='Catalogo'
    and f.normalized_name=case
      when lower(btrim(r.raw_data->>'Franchise'))='rupaul''s drag race' then 'rupaul''s drag race us'
      when lower(btrim(r.raw_data->>'Franchise'))='drag race mexìco' then 'drag race méxico'
      else lower(regexp_replace(btrim(r.raw_data->>'Franchise'),'\s+',' ','g')) end
    and s.season_number=(r.raw_data->>'Stagione')::integer
    and q.normalized_name=lower(regexp_replace(btrim(r.raw_data->>'Nome queen'),'\s+',' ','g'));

  update public.drag_race_catalog_duplicate_reviews r set resolved_entity_id=q.id
  from public.drag_race_catalog_queens q
  where r.sync_run_id=p_sync_run_id and r.entity_type='QUEEN' and q.normalized_name=r.candidate_key;
  update public.drag_race_catalog_duplicate_reviews r set resolved_entity_id=f.id
  from public.drag_race_catalog_franchises f
  where r.sync_run_id=p_sync_run_id and r.entity_type='FRANCHISE'
    and f.normalized_name in ('rupaul''s drag race us','drag race méxico');

  update public.drag_race_catalog_sync_runs set status='SUCCEEDED',completed_at=now(),
    error_details=jsonb_build_array(
      jsonb_build_object('code','CATALOG_APPLIED','franchises',v_franchises,'seasons',v_seasons,'queens',v_queens,'participations',v_participations),
      jsonb_build_object('code','IMAGE_LICENSE_REVIEW_REQUIRED','message','Image URLs are preserved from the owner workbook; license and reachability have not been independently verified.')
    ) where id=p_sync_run_id;

  return jsonb_build_object('ok',true,'alreadyApplied',false,'franchises',v_franchises,
    'seasons',v_seasons,'queens',v_queens,'participations',v_participations);
end;
$$;

revoke all on function public.drag_race_apply_catalog_import(uuid) from public,anon;
grant execute on function public.drag_race_apply_catalog_import(uuid) to authenticated;
commit;
