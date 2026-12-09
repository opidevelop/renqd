create or replace function private.can_view_soundcheck_profile(p_target uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select p_target = auth.uid()
    or (
      p_target is not null
      and not private.is_user_blocked_with(p_target)
      and exists (
        select 1
        from public.public_profiles pp
        where pp.user_id = p_target
          and (
            coalesce(pp.is_private, false) = false
            or exists (
              select 1
              from public.user_follows uf
              where uf.follower_id = auth.uid()
                and uf.followed_id = p_target
                and uf.status = 'ACCEPTED'
            )
          )
      )
    );
$function$;

revoke all on function private.can_view_soundcheck_profile(uuid) from public, anon, authenticated;

create or replace function public.renqd_soundcheck_get_profile_stats(p_username text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_target uuid;
  v_private boolean;
  v_follow boolean := false;
  v_modes jsonb;
  v_genres jsonb;
  v_results jsonb;
begin
  if v_user is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode = '42501';
  end if;

  select pp.user_id, coalesce(pp.is_private, false)
    into v_target, v_private
  from public.public_profiles pp
  join public.profiles p on p.id = pp.user_id and p.status = 'APPROVED'
  where lower(pp.username) = lower(trim(p_username));

  if v_target is null then
    raise exception 'Profilo non disponibile' using errcode = 'P0002';
  end if;

  if v_target <> v_user and private.is_user_blocked_with(v_target) then
    raise exception 'Profilo non accessibile' using errcode = '42501';
  end if;

  if v_private and v_target <> v_user then
    select exists (
      select 1 from public.user_follows uf
      where uf.follower_id = v_user
        and uf.followed_id = v_target
        and uf.status = 'ACCEPTED'
    ) into v_follow;
    if not v_follow then
      raise exception 'Profilo non accessibile' using errcode = '42501';
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'mode', mode, 'matchesPlayed', matches_played, 'totalScore', total_score,
    'bestScore', best_score, 'correct', correct_count, 'wrong', wrong_count,
    'skipped', skipped_count, 'bestCombo', best_combo
  ) order by mode), '[]'::jsonb)
  into v_modes
  from private.soundcheck_user_stats where user_id = v_target;

  select coalesce(jsonb_agg(jsonb_build_object(
    'genre', genre, 'matchesSelected', matches_selected
  ) order by matches_selected desc, genre), '[]'::jsonb)
  into v_genres
  from private.soundcheck_favourite_genres where user_id = v_target;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'mode', mode, 'gameType', game_type, 'score', score,
    'correct', correct_count, 'wrong', wrong_count, 'skipped', skipped_count,
    'bestCombo', best_combo, 'normalizedScore', normalized_score,
    'tier', tier, 'createdAt', created_at
  ) order by created_at desc), '[]'::jsonb)
  into v_results
  from (
    select * from private.soundcheck_results
    where user_id = v_target
    order by created_at desc
    limit 20
  ) recent;

  return jsonb_build_object(
    'modes', v_modes,
    'favouriteGenres', v_genres,
    'recentResults', v_results
  );
end;
$function$;

revoke all on function public.renqd_soundcheck_get_profile_stats(text) from public, anon;
grant execute on function public.renqd_soundcheck_get_profile_stats(text) to authenticated;


create or replace function public.renqd_soundcheck_get_profile_badges(p_username text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_target uuid;
  v_result jsonb;
begin
  if v_user is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode = '42501';
  end if;

  select pp.user_id into v_target
  from public.public_profiles pp
  join public.profiles p on p.id = pp.user_id and p.status = 'APPROVED'
  where lower(pp.username) = lower(trim(p_username));

  if v_target is null or not private.can_view_soundcheck_profile(v_target) then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'artistId', artist_id, 'artistName', artist_name, 'tier', tier,
    'score', normalized_score, 'matchesPlayed', matches_played, 'updatedAt', updated_at
  ) order by normalized_score desc, artist_name), '[]'::jsonb)
  into v_result
  from private.soundcheck_artist_badges
  where user_id = v_target;

  return v_result;
end;
$function$;

create or replace function public.renqd_soundcheck_get_profile_achievements(p_username text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_target uuid;
  v_result jsonb;
begin
  if v_user is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode = '42501';
  end if;

  select pp.user_id into v_target
  from public.public_profiles pp
  join public.profiles p on p.id = pp.user_id and p.status = 'APPROVED'
  where lower(pp.username) = lower(trim(p_username));

  if v_target is null or not private.can_view_soundcheck_profile(v_target) then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'code', achievement_code, 'unlockedAt', unlocked_at, 'metadata', metadata
  ) order by unlocked_at), '[]'::jsonb)
  into v_result
  from private.soundcheck_achievements
  where user_id = v_target;

  return v_result;
end;
$function$;

revoke all on function public.renqd_soundcheck_get_profile_badges(text) from public, anon;
grant execute on function public.renqd_soundcheck_get_profile_badges(text) to authenticated;
revoke all on function public.renqd_soundcheck_get_profile_achievements(text) from public, anon;
grant execute on function public.renqd_soundcheck_get_profile_achievements(text) to authenticated;
