begin;

-- Result presentation (LIVE vs REVEAL) is independent from public/private
-- access for standard Renqs. Name 'Em All keeps its dedicated visibility gate.
create or replace function private.renqd_is_public_feed_ranking(p_ranking_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
  select exists(
    select 1 from public.rankings r
    join public.public_profiles pp on pp.user_id = r.user_id
    where r.id = p_ranking_id
      and r.status = 'COMPLETED'
      and (r.visibility = 'LIVE' or (r.mode <> 'POKEMON_NAME_EM_ALL' and r.visibility = 'REVEAL'))
      and r.deleted_at is null
      and r.hidden_at is null
      and coalesce(r.settings ->> 'access', 'public') = 'public'
      and pp.is_private = false
      and r.settings ? 'savedAt'
  );
$function$;

create or replace function private.renqd_record_ranking_published_activity()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
begin
  if coalesce(old.settings ->> 'savedAt', '') = ''
     and coalesce(new.settings ->> 'savedAt', '') <> ''
     and new.status = 'COMPLETED'
     and (new.visibility = 'LIVE' or (new.mode <> 'POKEMON_NAME_EM_ALL' and new.visibility = 'REVEAL'))
     and new.deleted_at is null
     and new.hidden_at is null
     and coalesce(new.settings ->> 'access', 'public') = 'public'
     and exists (select 1 from public.public_profiles pp where pp.user_id = new.user_id and pp.is_private = false) then
    insert into public.ranking_activity(ranking_id, actor_id, event_type, payload)
    values (new.id, new.user_id, 'RANKING_PUBLISHED', jsonb_build_object('rankingTitle', new.title, 'rankingMode', new.mode));
  end if;
  return new;
end;
$function$;

create or replace function public.renqd_discover_social(p_query text default null, p_limit integer default 12)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog', 'pub...[truncated]