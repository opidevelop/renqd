begin;

create or replace function public.renqd_restore_all_rankings()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer := 0;
begin
  if v_user_id is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode = '42501';
  end if;

  update public.rankings
  set deleted_at = null,
      deleted_by = null,
      updated_at = now()
  where user_id = v_user_id
    and deleted_at is not null
    and deleted_by = v_user_id
    and hidden_at is null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.renqd_permanently_delete_all_rankings()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user_id uuid := auth.uid();
  v_ranking_ids uuid[];
  v_cover_paths text[];
  v_deleted integer := 0;
  v_safe_cover_paths text[];
begin
  if v_user_id is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode = '42501';
  end if;

  select
    coalesce(array_agg(r.id), '{}'::uuid[]),
    coalesce(array_agg(distinct nullif(r.settings->>'coverImagePath', '')) filter (where nullif(r.settings->>'coverImagePath', '') is not null), '{}'::text[])
  into v_ranking_ids, v_cover_paths
  from public.rankings r
  where r.user_id = v_user_id
    and r.deleted_at is not null
    and r.deleted_by = v_user_id
    and r.hidden_at is null
  for update;

  if cardinality(v_ranking_ids) = 0 then
    return jsonb_build_object('deletedCount', 0, 'coverPaths', '[]'::jsonb);
  end if;

  delete from public.rankings
  where id = any(v_ranking_ids)
    and user_id = v_user_id
    and deleted_at is not null
    and deleted_by = v_user_id
    and hidden_at is null;

  get diagnostics v_deleted = row_count;

  delete from public.custom_items ci
  where ci.owner_id = v_user_id
    and ci.is_reusable = false
    and not exists (
      select 1 from public.ranking_items ri
      where ri.custom_item_id = ci.id
    );

  select coalesce(array_agg(path), '{}'::text[])
  into v_safe_cover_paths
  from unnest(v_cover_paths) as paths(path)
  where not exists (
    select 1 from public.rankings r
    where r.settings->>'coverImagePath' = path
  );

  return jsonb_build_object(
    'deletedCount', v_deleted,
    'coverPaths', to_jsonb(v_safe_cover_paths)
  );
end;
$$;

create or replace function public.renqd_soft_delete_all_drafts()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer := 0;
begin
  if v_user_id is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode = '42501';
  end if;

  update public.rankings
  set deleted_at = now(),
      deleted_by = v_user_id,
      updated_at = now()
  where user_id = v_user_id
    and status = 'DRAFT'
    and deleted_at is null
    and hidden_at is null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.renqd_restore_all_rankings() from public, anon;
revoke all on function public.renqd_permanently_delete_all_rankings() from public, anon;
revoke all on function public.renqd_soft_delete_all_drafts() from public, anon;
grant execute on function public.renqd_restore_all_rankings() to authenticated;
grant execute on function public.renqd_permanently_delete_all_rankings() to authenticated;
grant execute on function public.renqd_soft_delete_all_drafts() to authenticated;

commit;
