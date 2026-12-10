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
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_query text := nullif(left(trim(coalesce(p_query, '')), 80), '');
  v_limit integer := greatest(1, least(coalesce(p_limit, 12), 24));
  v_users jsonb;
  v_rankings jsonb;
begin
  if v_user_id is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode = '42501';
  end if;
  if v_query is not null and char_length(v_query) < 2 then v_query := null; end if;

  select coalesce(jsonb_agg(x.item order by x.score desc, x.username), '[]'::jsonb) into v_users
  from (
    select jsonb_build_object(
      'userId', pp.user_id,
      'username', pp.username,
      'displayName', case when pp.is_private and not exists(select 1 from public.user_follows f where f.follower_id = v_user_id and f.followed_id = pp.user_id and f.status = 'ACCEPTED') then pp.username else coalesce(nullif(pp.display_name, ''), pp.username) end,
      'avatarUrl', case when pp.is_private and not exists(select 1 from public.user_follows f where f.follower_id = v_user_id and f.followed_id = pp.user_id and f.status = 'ACCEPTED') then null else pp.avatar_url end,
      'isPrivate', pp.is_private,
      'followStatus', (select f.status from public.user_follows f where f.follower_id = v_user_id and f.followed_id = pp.user_id limit 1),
      'followerCount', (select count(*) from public.user_follows f where f.followed_id = pp.user_id and f.status = 'ACCEPTED')
    ) item,
    ((select count(*) from public.user_follows mutual where mutual.followed_id = pp.user_id and mutual.status = 'ACCEPTED' and exists(select 1 from public.user_follows mine where mine.follower_id = v_user_id and mine.followed_id = mutual.follower_id and mine.status = 'ACCEPTED')) * 3
     + (select count(*) from public.user_follows f where f.followed_id = pp.user_id and f.status = 'ACCEPTED')
     + (select count(distinct own.settings ->> 'category') from public.rankings own
        where own.user_id = v_user_id and own.status = 'COMPLETED' and own.settings ? 'savedAt'
          and exists(select 1 from public.rankings theirs where theirs.user_id = pp.user_id and theirs.status = 'COMPLETED' and theirs.settings ? 'savedAt'
            and theirs.settings ->> 'category' = own.settings ->> 'category')) * 2
     + least((select count(*) from public.ranking_activity activity where activity.actor_id = pp.user_id and activity.created_at > now() - interval '30 days'), 5)
    ) score,
    pp.username
    from public.public_profiles pp
    join public.profiles p on p.id = pp.user_id and p.status = 'APPROVED'
    where pp.user_id <> v_user_id
      and not exists(select 1 from public.user_follows f where f.follower_id = v_user_id and f.followed_id = pp.user_id and f.status in ('PENDING', 'ACCEPTED'))
      and (v_query is null or strpos(lower(pp.username), lower(v_query)) > 0 or (not pp.is_private and strpos(lower(pp.display_name), lower(v_query)) > 0))
    order by score desc, pp.username
    limit v_limit
  ) x;

  select coalesce(jsonb_agg(x.item order by x.created_at desc), '[]'::jsonb) into v_rankings
  from (
    select jsonb_build_object(
      'id', r.id,
      'slug', r.public_slug,
      'title', r.title,
      'mode', r.mode,
      'coverImageUrl', r.settings ->> 'coverImageUrl',
      'creator', jsonb_build_object('username', pp.username, 'displayName', coalesce(nullif(pp.display_name, ''), pp.username), 'avatarUrl', pp.avatar_url)
    ) item,
    r.completed_at created_at
    from public.rankings r
    join public.public_profiles pp on pp.user_id = r.user_id and pp.is_private = false
    join public.profiles p on p.id = r.user_id and p.status = 'APPROVED'
    where r.user_id <> v_user_id
      and r.status = 'COMPLETED'
      and (r.visibility = 'LIVE' or (r.mode <> 'POKEMON_NAME_EM_ALL' and r.visibility = 'REVEAL'))
      and r.deleted_at is null
      and r.hidden_at is null
      and coalesce(r.settings ->> 'access', 'public') = 'public'
      and r.settings ? 'savedAt'
      and (v_query is null or strpos(lower(r.title), lower(v_query)) > 0 or strpos(lower(pp.username), lower(v_query)) > 0 or strpos(lower(pp.display_name), lower(v_query)) > 0)
    order by r.completed_at desc nulls last, r.created_at desc
    limit v_limit
  ) x;

  return jsonb_build_object('users', v_users, 'rankings', v_rankings);
end;
$function$;

create or replace function public.renqd_get_social_feed(
  p_event_types text[] default null,
  p_before timestamp with time zone default null,
  p_limit integer default 30
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_items jsonb;
begin
  if v_user_id is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 50 then
    raise exception 'Limite feed non valido' using errcode = '22023';
  end if;
  if p_event_types is not null and exists(
    select 1 from unnest(p_event_types) t
    where t not in ('RANKING_PUBLISHED', 'RANKING_LIKED', 'RANKING_COMMENTED', 'DRAG_RACE_COMPLETED')
  ) then raise exception 'Filtro attività non valido' using errcode = '22023'; end if;

  select coalesce(jsonb_agg(feed.item order by feed.created_at desc, feed.id desc), '[]'::jsonb)
  into v_items
  from (
    select jsonb_build_object(
      'id', a.id, 'eventType', a.event_type, 'createdAt', a.created_at,
      'actor', jsonb_build_object('userId', pp.user_id, 'username', pp.username, 'displayName', coalesce(nullif(pp.display_name, ''), pp.username), 'avatarUrl', pp.avatar_url),
      'ranking', jsonb_build_object('id', r.id, 'slug', r.public_slug, 'title', r.title, 'mode', r.mode, 'coverImageUrl', r.settings ->> 'coverImageUrl', 'itemCount', (select count(*) from public.ranking_items ri where ri.ranking_id = r.id))
    ) item, a.created_at, a.id
    from public.ranking_activity a
    join public.user_follows f on f.followed_id = a.actor_id and f.follower_id = v_user_id and f.status = 'ACCEPTED'
    join public.public_profiles pp on pp.user_id = a.actor_id and pp.is_private = false
    join public.rankings r on r.id = a.ranking_id
    where a.actor_id is not null
      and (p_event_types is null or a.event_type = any(p_event_types))
      and (p_before is null or a.created_at < p_before)
      and r.status = 'COMPLETED'
      and (r.visibility = 'LIVE' or (r.mode <> 'POKEMON_NAME_EM_ALL' and r.visibility = 'REVEAL'))
      and r.deleted_at is null
      and r.hidden_at is null
      and coalesce(r.settings ->> 'access', 'public') = 'public'
      and r.settings ? 'savedAt'
      and not private.is_user_blocked_with(a.actor_id)
      and not private.is_user_blocked_with(r.user_id)
    union all
    select jsonb_build_object(
      'id', a.id, 'eventType', 'DRAG_RACE_COMPLETED', 'createdAt', a.created_at,
      'actor', jsonb_build_object('userId', pp.user_id, 'username', pp.username, 'displayName', coalesce(nullif(pp.display_name, ''), pp.username), 'avatarUrl', pp.avatar_url),
      'dragRace', jsonb_build_object('sessionId', a.session_id, 'mode', a.mode, 'summary', a.summary)
    ) item, a.created_at, a.id
    from public.drag_race_activity a
    join public.user_follows f on f.followed_id = a.actor_id and f.follower_id = v_user_id and f.status = 'ACCEPTED'
    join public.public_profiles pp on pp.user_id = a.actor_id and pp.is_private = false
    where a.actor_id is not null
      and (p_event_types is null or 'DRAG_RACE_COMPLETED' = any(p_event_types))
      and (p_before is null or a.created_at < p_before)
      and private.can_view_drag_race_stats(a.actor_id, a.mode)
      and not private.is_user_blocked_with(a.actor_id)
  ) feed
  order by feed.created_at desc, feed.id desc
  limit p_limit;

  return jsonb_build_object('items', v_items);
end;
$function$;

commit;
