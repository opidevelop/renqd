create or replace function public.drag_race_create_session(
  p_mode text,
  p_config jsonb default '{}'::jsonb,
  p_state jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  v_id uuid;
  v_codes text[];
  v_code text;
  v_season_ids uuid[] := array[]::uuid[];
  v_week date := date_trunc('week', now())::date;
  v_month date := date_trunc('month', now())::date;
begin
  if auth.uid() is null or not private.is_approved_user() then raise exception 'Account non autorizzato'; end if;
  if p_mode not in ('SEASON_SIMULATOR','TRACK_RECORD','GUESS_THEM_ALL','GUESS_THE_LIPSYNC','SLAYOFF','LIPSYNC_FOR_YOUR_LIFE') then raise exception 'Modalità non valida'; end if;
  if jsonb_typeof(coalesce(p_config,'{}'::jsonb)) <> 'object'
    or jsonb_typeof(coalesce(p_state,'{}'::jsonb)) <> 'object'
    or octet_length(coalesce(p_config,'{}'::jsonb)::text) > 32000
    or octet_length(coalesce(p_state,'{}'::jsonb)::text) > 64000 then raise exception 'Configurazione o stato non valido'; end if;

  if jsonb_typeof(p_config->'franchises') = 'array' then
    select coalesce(array_agg(distinct value), array[]::text[]) into v_codes
    from jsonb_array_elements_text(p_config->'franchises') as t(value) where value <> '';
  elsif jsonb_typeof(p_config->'franchiseCodes') = 'array' then
    select coalesce(array_agg(distinct value), array[]::text[]) into v_codes
    from jsonb_array_elements_text(p_config->'franchiseCodes') as t(value) where value <> '';
  else v_codes := array[]::text[];
  end if;

  foreach v_code in array v_codes loop
    if not exists (select 1 from public.drag_race_catalog_franchises f where f.metadata->>'legacy_code' = v_code) then
      raise exception 'Franchise non valido';
    end if;
  end loop;

  if jsonb_typeof(p_config->'seasonIds') = 'array' then
    select coalesce(array_agg(value::uuid),array[]::uuid[]) into v_season_ids
    from jsonb_array_elements_text(p_config->'seasonIds') as t(value);
    if cardinality(v_season_ids)=0 then raise exception 'Seleziona almeno una stagione'; end if;
    if exists (
      select 1
      from unnest(v_season_ids) as selected(id)
      left join public.drag_race_catalog_seasons s on s.id=selected.id
      left join public.drag_race_catalog_franchises f on f.id=s.franchise_id
      where s.id is null or not (f.metadata->>'legacy_code'=any(v_codes))
    ) then raise exception 'Stagione non valida per i franchise selezionati'; end if;
  end if;

  if not ('ALL' = any(v_codes)) then v_codes := array_append(v_codes, 'ALL'); end if;
  if cardinality(v_codes) = 0 then v_codes := array['ALL']; end if;

  insert into public.drag_race_sessions(user_id, mode, config, state)
  values (auth.uid(), p_mode, coalesce(p_config,'{}'::jsonb), coalesce(p_state,'{}'::jsonb))
  returning id into v_id;

  foreach v_code in array v_codes loop
    if v_code <> 'ALL' then
      update public.drag_race_catalog_franchises
      set usage_count = usage_count + 1, updated_at = now()
      where metadata->>'legacy_code' = v_code;
    end if;

    insert into public.drag_race_user_stats(user_id,mode,franchise_code,games_started,games_completed,games_interrupted,queen_guessed_total,last_played_at,updated_at)
    values (auth.uid(),p_mode,v_code,1,0,0,0,now(),now())
    on conflict (user_id,mode,franchise_code) do update set
      games_started=drag_race_user_stats.games_started+1,last_played_at=now(),updated_at=now();

    insert into public.drag_race_user_period_stats(user_id,mode,franchise_code,period_type,period_start,games_started,last_played_at,updated_at)
    values
      (auth.uid(),p_mode,v_code,'WEEKLY',v_week,1,now(),now()),
      (auth.uid(),p_mode,v_code,'MONTHLY',v_month,1,now(),now())
    on conflict (user_id,mode,franchise_code,period_type,period_start) do update set
      games_started=drag_race_user_period_stats.games_started+1,last_played_at=now(),updated_at=now();
  end loop;
  return v_id;
end;
$function$;

create or replace function public.drag_race_add_guess_them_all_queen_counts(
  p_session_id uuid,
  p_franchise_results jsonb
)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  v_session public.drag_race_sessions%rowtype;
  item record;
  v_codes text[];
  v_season_ids uuid[] := array[]::uuid[];
  v_guessed integer;
  v_total integer;
  v_expected integer;
  v_rows integer;
  v_week date := date_trunc('week',now())::date;
  v_month date := date_trunc('month',now())::date;
begin
  if auth.uid() is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select * into v_session from public.drag_race_sessions
    where id=p_session_id and user_id=auth.uid() for update;
  if not found or v_session.mode<>'GUESS_THEM_ALL' or v_session.status not in ('COMPLETED','ABANDONED') then
    raise exception 'Sessione Guess Them All non disponibile' using errcode='P0002';
  end if;
  if jsonb_typeof(p_franchise_results)<>'object' or octet_length(p_franchise_results::text)>16000
    or not (p_franchise_results ? 'ALL') then raise exception 'Statistiche Guess Them All non valide'; end if;
  if jsonb_typeof(v_session.config->'franchises')<>'array' then raise exception 'Configurazione franchise non valida'; end if;

  select coalesce(array_agg(distinct value),array[]::text[]) into v_codes
  from jsonb_array_elements_text(v_session.config->'franchises') as t(value) where value<>'';
  if cardinality(v_codes)=0 then raise exception 'Selezione franchise mancante'; end if;

  if jsonb_typeof(v_session.config->'seasonIds')='array' then
    select coalesce(array_agg(value::uuid),array[]::uuid[]) into v_season_ids
    from jsonb_array_elements_text(v_session.config->'seasonIds') as t(value);
    if cardinality(v_season_ids)=0 then raise exception 'Selezione stagioni mancante'; end if;
  end if;

  for item in select key,value from jsonb_each(p_franchise_results) loop
    if jsonb_typeof(item.value)<>'object' then raise exception 'Risultato franchise non valido'; end if;
    v_guessed:=greatest(0,coalesce((item.value->>'guessed')::integer,0));
    v_total:=greatest(0,coalesce((item.value->>'total')::integer,0));
    if v_guessed>v_total then raise exception 'Numero Queen indovinate non valido'; end if;

    if item.key='ALL' then
      select count(distinct p.queen_id)::integer into v_expected
      from public.drag_race_catalog_participations p
      join public.drag_race_catalog_seasons s on s.id=p.season_id
      join public.drag_race_catalog_franchises f on f.id=s.franchise_id
      where f.metadata->>'legacy_code'=any(v_codes)
        and (cardinality(v_season_ids)=0 or s.id=any(v_season_ids));
    else
      if not (item.key=any(v_codes)) then raise exception 'Franchise non selezionato'; end if;
      select count(distinct p.queen_id)::integer into v_expected
      from public.drag_race_catalog_participations p
      join public.drag_race_catalog_seasons s on s.id=p.season_id
      join public.drag_race_catalog_franchises f on f.id=s.franchise_id
      where f.metadata->>'legacy_code'=item.key
        and (cardinality(v_season_ids)=0 or s.id=any(v_season_ids));
    end if;
    if v_total<>coalesce(v_expected,0) then raise exception 'Il totale Queen non corrisponde al catalogo'; end if;

    update public.drag_race_user_stats
    set queen_guessed_total=queen_guessed_total+v_guessed,updated_at=now()
    where user_id=auth.uid() and mode='GUESS_THEM_ALL' and franchise_code=item.key;
    get diagnostics v_rows=row_count;
    if v_rows<>1 then raise exception 'Statistiche aggregate non inizializzate per il franchise'; end if;

    update public.drag_race_user_period_stats
    set queen_guessed_total=queen_guessed_total+v_guessed,updated_at=now()
    where user_id=auth.uid() and mode='GUESS_THEM_ALL' and franchise_code=item.key
      and ((period_type='WEEKLY' and period_start=v_week) or (period_type='MONTHLY' and period_start=v_month));
    get diagnostics v_rows=row_count;
    if v_rows<>2 then raise exception 'Statistiche periodiche non inizializzate per il franchise'; end if;
  end loop;
  return true;
end;
$function$;
