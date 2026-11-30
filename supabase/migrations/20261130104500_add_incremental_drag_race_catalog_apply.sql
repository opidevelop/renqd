create or replace function public.drag_race_apply_catalog_incremental(p_sync_run_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_run public.drag_race_catalog_sync_runs%rowtype;
  v_row record;
  v_franchise_id uuid;
  v_season_id uuid;
  v_queen_id uuid;
  v_participation_id uuid;
  v_normalized text;
  v_franchise_name text;
  v_season_number integer;
  v_queen_name text;
  v_resolution text;
  v_existing_queen uuid;
  v_country_code text;
  v_country_name text;
  v_flag text;
  v_franchises integer := 0;
  v_seasons integer := 0;
  v_queens integer := 0;
  v_participations integer := 0;
  v_rows integer := 0;
  v_reviews integer := 0;
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles
    where id=v_user_id and status='APPROVED' and role='OWNER'
  ) then
    raise exception 'Operazione riservata a OWNER approvato' using errcode='42501';
  end if;
  select * into v_run from public.drag_race_catalog_sync_runs where id=p_sync_run_id for update;
  if not found then raise exception 'Importazione non trovata' using errcode='P0002'; end if;
  if v_run.status='SUCCEEDED' then
    return jsonb_build_object('ok',true,'alreadyApplied',true,'franchises',v_run.franchise_count,'seasons',v_run.season_count,'queens',v_run.queen_count,'participations',v_run.participation_count);
  end if;
  if v_run.status<>'NEEDS_REVIEW' or v_run.source_version not like 'catalog-manual-incremental-%' then
    raise exception 'Importazione incrementale non pronta' using errcode='22023';
  end if;
  select count(*) into v_reviews from public.drag_race_catalog_duplicate_reviews where sync_run_id=p_sync_run_id and status<>'RESOLVED';
  if v_reviews>0 then raise exception 'Restano % revisioni da completare',v_reviews using errcode='22023'; end if;
  select count(*) into v_rows from public.drag_race_catalog_import_rows where sync_run_id=p_sync_run_id and status='INVALID';
  if v_rows>0 then raise exception 'Il caricamento contiene % righe non valide',v_rows using errcode='22023'; end if;
  select count(*) into v_rows from public.drag_race_catalog_import_rows where sync_run_id=p_sync_run_id and status in ('VALID','PENDING');
  if v_rows=0 then raise exception 'Nessuna nuova riga da applicare' using errcode='22023'; end if;
  update public.drag_race_catalog_sync_runs set status='APPLYING' where id=p_sync_run_id;

  for v_row in select id,row_number,raw_data from public.drag_race_catalog_import_rows
    where sync_run_id=p_sync_run_id and sheet_name='Franchise' and status in ('VALID','PENDING') order by row_number
  loop
    v_franchise_name:=btrim(coalesce(v_row.raw_data->>'Franchise',''));
    v_normalized:=lower(regexp_replace(v_franchise_name,'\s+',' ','g'));
    select id into v_franchise_id from public.drag_race_catalog_franchises where normalized_name=v_normalized limit 1;
    if v_franchise_id is null then
      v_country_code:=nullif(upper(btrim(v_row.raw_data->>'_countryCode')),'');
      v_country_name:=nullif(btrim(v_row.raw_data->>'_countryName'),'');
      v_flag:=nullif(btrim(v_row.raw_data->>'_flagEmoji'),'');
      if v_country_code is not null and v_country_code !~ '^[A-Z]{2}$' then raise exception 'Codice paese non valido per %',v_franchise_name using errcode='22023'; end if;
      insert into public.drag_race_catalog_franchises(name,normalized_name,image_url,country_code,country_name,flag_emoji,sort_order,metadata)
      values(v_franchise_name,v_normalized,v_row.raw_data->>'Immagine',v_country_code,coalesce(v_country_name,'International'),coalesce(v_flag,'🌍'),
        coalesce((select max(sort_order)+1 from public.drag_race_catalog_franchises),0),
        jsonb_build_object('source','owner_workbook','source_version',v_run.source_version,'image_source_url',v_row.raw_data->>'_originalImageUrl','image_license_status','UNVERIFIED'))
      returning id into v_franchise_id;
      v_franchises:=v_franchises+1;
      insert into public.drag_race_catalog_change_log(entity_type,entity_id,field_name,previous_value,new_value,actor_id,reason,sync_run_id)
      values('FRANCHISE',v_franchise_id,'created',null,jsonb_build_object('name',v_franchise_name,'image_url',v_row.raw_data->>'Immagine','country_code',v_country_code,'country_name',v_country_name,'flag_emoji',v_flag),
        v_user_id,'Nuovo franchise aggiunto dal pannello catalogo',p_sync_run_id);
    end if;
    update public.drag_race_catalog_import_rows set status='APPLIED',resolved_entity_ids=jsonb_build_object('franchise_id',v_franchise_id) where id=v_row.id;
  end loop;

  for v_row in select id,row_number,raw_data from public.drag_race_catalog_import_rows
    where sync_run_id=p_sync_run_id and sheet_name='Poster' and status in ('VALID','PENDING') order by row_number
  loop
    v_franchise_name:=btrim(coalesce(v_row.raw_data->>'Franchise',''));
    v_normalized:=lower(regexp_replace(v_franchise_name,'\s+',' ','g'));
    select id into v_franchise_id from public.drag_race_catalog_franchises
    where normalized_name=case when v_normalized='rupaul''s drag race' then 'rupaul''s drag race us' when v_normalized='drag race mexìco' then 'drag race méxico' else v_normalized end limit 1;
    if v_franchise_id is null then raise exception 'Franchise non trovato: %',v_franchise_name using errcode='22023'; end if;
    v_season_number:=nullif(v_row.raw_data->>'Stagione','')::integer;
    if v_season_number is null or v_season_number<1 then raise exception 'Numero stagione non valido' using errcode='22023'; end if;
    select id into v_season_id from public.drag_race_catalog_seasons where franchise_id=v_franchise_id and season_number=v_season_number limit 1;
    if v_season_id is null then
      insert into public.drag_race_catalog_seasons(franchise_id,season_number,name,poster_url,metadata)
      select v_franchise_id,v_season_number,f.name||case when f.normalized_name like '% drag race uk%' then ' · Series ' else ' · Season ' end||v_season_number,
        v_row.raw_data->>'Immagine',jsonb_build_object('source','owner_workbook','source_version',v_run.source_version,'source_row',v_row.row_number,'image_source_url',v_row.raw_data->>'_originalImageUrl','image_license_status','UNVERIFIED')
      from public.drag_race_catalog_franchises f where f.id=v_franchise_id returning id into v_season_id;
      v_seasons:=v_seasons+1;
      insert into public.drag_race_catalog_change_log(entity_type,entity_id,field_name,previous_value,new_value,actor_id,reason,sync_run_id)
      values('SEASON',v_season_id,'created',null,jsonb_build_object('franchise_id',v_franchise_id,'season_number',v_season_number,'poster_url',v_row.raw_data->>'Immagine'),
        v_user_id,'Nuova stagione aggiunta dal pannello catalogo',p_sync_run_id);
    end if;
    update public.drag_race_catalog_import_rows set status='APPLIED',resolved_entity_ids=jsonb_build_object('franchise_id',v_franchise_id,'season_id',v_season_id) where id=v_row.id;
  end loop;

  for v_row in select id,row_number,raw_data from public.drag_race_catalog_import_rows
    where sync_run_id=p_sync_run_id and sheet_name='Catalogo' and status in ('VALID','PENDING') order by row_number
  loop
    v_franchise_name:=btrim(coalesce(v_row.raw_data->>'Franchise',''));
    v_normalized:=lower(regexp_replace(v_franchise_name,'\s+',' ','g'));
    select id into v_franchise_id from public.drag_race_catalog_franchises
    where normalized_name=case when v_normalized='rupaul''s drag race' then 'rupaul''s drag race us' when v_normalized='drag race mexìco' then 'drag race méxico' else v_normalized end limit 1;
    v_season_number:=nullif(v_row.raw_data->>'Stagione','')::integer;
    select id into v_season_id from public.drag_race_catalog_seasons where franchise_id=v_franchise_id and season_number=v_season_number limit 1;
    if v_franchise_id is null or v_season_id is null then raise exception 'Franchise o stagione non trovati per la Queen %',v_row.raw_data->>'Nome queen' using errcode='22023'; end if;
    v_queen_name:=btrim(coalesce(v_row.raw_data->>'Nome queen',''));
    v_normalized:=lower(regexp_replace(v_queen_name,'\s+',' ','g'));
    select resolution into v_resolution from public.drag_race_catalog_duplicate_reviews
      where sync_run_id=p_sync_run_id and entity_type='QUEEN' and candidate_key=v_normalized and status='RESOLVED' limit 1;
    v_queen_id:=null;
    if v_resolution is distinct from 'SEPARATE_IDENTITIES' then
      select id into v_existing_queen from public.drag_race_catalog_queens
        where normalized_name=v_normalized and identity_status<>'MERGED' order by created_at,id limit 1;
      v_queen_id:=v_existing_queen;
    end if;
    if v_queen_id is null then
      insert into public.drag_race_catalog_queens(name,normalized_name,aliases,image_url,image_source_url,image_license,identity_status,metadata)
      values(v_queen_name,v_normalized,'{}',v_row.raw_data->>'Immagine',v_row.raw_data->>'_originalImageUrl','UNVERIFIED_SOURCE_WORKBOOK','VERIFIED',
        jsonb_build_object('source','owner_workbook','source_version',v_run.source_version,'image_license_status','UNVERIFIED'))
      returning id into v_queen_id;
      v_queens:=v_queens+1;
      insert into public.drag_race_catalog_change_log(entity_type,entity_id,field_name,previous_value,new_value,actor_id,reason,sync_run_id)
      values('QUEEN',v_queen_id,'created',null,jsonb_build_object('name',v_queen_name,'image_url',v_row.raw_data->>'Immagine'),
        v_user_id,'Nuova Queen aggiunta dal pannello catalogo',p_sync_run_id);
    end if;
    v_participation_id:=null;
    insert into public.drag_race_catalog_participations(queen_id,season_id,final_placement,source_row_number,image_url,image_source_url,metadata)
    values(v_queen_id,v_season_id,nullif(btrim(v_row.raw_data->>'Placement finale'),''),v_row.row_number,
      v_row.raw_data->>'Immagine',v_row.raw_data->>'_originalImageUrl',jsonb_build_object('source','owner_workbook','source_version',v_run.source_version,'image_license_status','UNVERIFIED'))
    on conflict (queen_id,season_id) do nothing returning id into v_participation_id;
    if v_participation_id is not null then
      v_participations:=v_participations+1;
      insert into public.drag_race_catalog_change_log(entity_type,entity_id,field_name,previous_value,new_value,actor_id,reason,sync_run_id)
      values('PARTICIPATION',v_participation_id,'created',null,jsonb_build_object('queen_id',v_queen_id,'season_id',v_season_id,'final_placement',nullif(btrim(v_row.raw_data->>'Placement finale'),'')),
        v_user_id,'Nuova partecipazione aggiunta dal pannello catalogo',p_sync_run_id);
    end if;
    update public.drag_race_catalog_import_rows set status='APPLIED',
      resolved_entity_ids=jsonb_build_object('franchise_id',v_franchise_id,'season_id',v_season_id,'queen_id',v_queen_id,'participation_id',v_participation_id)
    where id=v_row.id;
  end loop;

  update public.drag_race_catalog_sync_runs set status='SUCCEEDED',completed_at=now(),
    franchise_count=v_franchises,season_count=v_seasons,queen_count=v_queens,participation_count=v_participations,
    error_details=jsonb_build_array(jsonb_build_object('code','INCREMENTAL_CATALOG_APPLIED','franchises',v_franchises,'seasons',v_seasons,'queens',v_queens,'participations',v_participations))
  where id=p_sync_run_id;
  return jsonb_build_object('ok',true,'alreadyApplied',false,'franchises',v_franchises,'seasons',v_seasons,'queens',v_queens,'participations',v_participations);
end;
$$;
revoke all on function public.drag_race_apply_catalog_incremental(uuid) from public, anon;
grant execute on function public.drag_race_apply_catalog_incremental(uuid) to authenticated;
