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
  v_season_ids text[] := array[]::text[];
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
    select coalesce(array_agg(value),array[]::text[]) into v_season_ids
    from jsonb_array_elements_text(p_config->'seasonIds') as t(value);
    if cardinality(v_season_ids)=0 then raise exception 'Seleziona almeno una stagione'; end if;
    if exists (
      select 1
      from unnest(v_season_ids) as selected(id)
      where not exists (
        select 1
        from public.drag_race_catalog_seasons s
        join public.drag_race_catalog_franchises f on f.id=s.franchise_id
        left join public.drag_race_catalog_legacy_crosswalk cw
          on cw.catalog_entity_id=s.id and cw.legacy_entity_type='SEASON' and cw.match_status='MATCHED'
        where (s.id::text=selected.id or cw.legacy_id=selected.id)
          and f.metadata->>'legacy_code'=any(v_codes)
      )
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
