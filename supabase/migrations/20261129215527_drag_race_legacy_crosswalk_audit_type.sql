begin;
alter table public.drag_race_catalog_change_log
  drop constraint if exists drag_race_catalog_change_log_entity_type_check;
alter table public.drag_race_catalog_change_log
  add constraint drag_race_catalog_change_log_entity_type_check
  check (entity_type = any (array['FRANCHISE','QUEEN','SEASON','PARTICIPATION','LEGACY_CROSSWALK']::text[]));

create or replace function public.drag_race_resolve_legacy_crosswalk(
  p_crosswalk_id uuid,
  p_resolution text,
  p_catalog_entity_id uuid default null
) returns jsonb
language plpgsql
security invoker
set search_path=public,pg_temp
as $$
declare
  v_row public.drag_race_catalog_legacy_crosswalk%rowtype;
  v_queen public.drag_race_catalog_queens%rowtype;
  v_new_value jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p where p.id=(select auth.uid())
      and p.status='APPROVED' and p.role='OWNER'
  ) then raise exception 'Operazione riservata a OWNER approvato' using errcode='42501'; end if;
  if p_resolution is null or p_resolution not in ('MATCH','NO_MATCH') then raise exception 'Decisione non valida'; end if;
  select * into v_row from public.drag_race_catalog_legacy_crosswalk
    where id=p_crosswalk_id for update;
  if not found or v_row.legacy_entity_type<>'QUEEN' then raise exception 'Revisione legacy non trovata'; end if;
  if v_row.match_status<>'NEEDS_REVIEW' then raise exception 'Revisione già risolta'; end if;

  if p_resolution='MATCH' then
    if p_catalog_entity_id is null then raise exception 'Queen catalogo obbligatoria'; end if;
    select * into v_queen from public.drag_race_catalog_queens where id=p_catalog_entity_id;
    if not found then raise exception 'Queen catalogo non trovata'; end if;
    v_new_value=jsonb_build_object('catalog_entity_id',v_queen.id,'catalog_name',v_queen.name,'resolution','OWNER_CONFIRMED_MATCH');
    update public.drag_race_catalog_legacy_crosswalk set catalog_entity_id=v_queen.id,
      match_status='MATCHED',match_method='OWNER_CONFIRMED',resolution='OWNER_CONFIRMED_MATCH',
      resolved_by=auth.uid(),resolved_at=now(),updated_at=now() where id=v_row.id;
  else
    if p_catalog_entity_id is not null then raise exception 'Non indicare una Queen per NO_MATCH'; end if;
    v_new_value=jsonb_build_object('catalog_entity_id',null,'resolution','OWNER_CONFIRMED_NO_MATCH');
    update public.drag_race_catalog_legacy_crosswalk set catalog_entity_id=null,
      match_status='NO_MATCH',match_method='OWNER_CONFIRMED',resolution='OWNER_CONFIRMED_NO_MATCH',
      resolved_by=auth.uid(),resolved_at=now(),updated_at=now() where id=v_row.id;
  end if;

  insert into public.drag_race_catalog_change_log(
    entity_type,entity_id,field_name,previous_value,new_value,actor_id,reason
  ) values (
    'LEGACY_CROSSWALK',v_row.id,'catalog_entity_id',
    jsonb_build_object('catalog_entity_id',v_row.catalog_entity_id),
    v_new_value,auth.uid(),'Conferma OWNER del crosswalk tra identità legacy e catalogo normalizzato.'
  );
  return jsonb_build_object('ok',true,'legacy_id',v_row.legacy_id,'resolution',p_resolution);
end;
$$;
commit;