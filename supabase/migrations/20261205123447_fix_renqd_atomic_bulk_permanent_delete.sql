create or replace function public.renqd_permanently_delete_all_rankings()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user_id uuid := auth.uid();
  v_cover_paths text[];
  v_safe_cover_paths text[];
  v_deleted integer := 0;
begin
  if v_user_id is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode = '42501';
  end if;

  with deleted as (
    delete from public.rankings
    where user_id = v_user_id
      and deleted_at is not null
      and deleted_by = v_user_id
      and hidden_at is null
    returning settings
  )
  select
    count(*)::integer,
    coalesce(
      array_agg(distinct nullif(settings->>'coverImagePath', ''))
        filter (where nullif(settings->>'coverImagePath', '') is not null),
      '{}'::text[]
    )
  into v_deleted, v_cover_paths
  from deleted;

  if v_deleted = 0 then
    return jsonb_build_object('deletedCount', 0, 'coverPaths', '[]'::jsonb);
  end if;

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
