create or replace function public.renqd_pokemon_daily_leaderboard_v2(
  p_game_mode text,
  p_period text default 'daily'
)
returns table(
  username text,
  wins bigint,
  total_xp bigint,
  games_played bigint,
  errors bigint,
  hints bigint,
  average_seconds numeric,
  rank_position bigint
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode='42501';
  end if;
  if p_game_mode not in ('DOKU','CONNECTIONS','DAILY_RED') then
    raise exception 'Modalità non valida' using errcode='22023';
  end if;
  if p_period not in ('daily','weekly') then
    raise exception 'Periodo non valido' using errcode='22023';
  end if;
  return query
  with totals as (
    select
      pr.username::text as username,
      count(*) filter (where coalesce(r.details->>'won','false')='true'
        or (p_game_mode='DAILY_RED' and r.details->>'result'='win'))::bigint as wins,
      coalesce(sum(r.awarded_xp),0)::bigint as total_xp,
      count(*)::bigint as games_played,
      coalesce(sum(greatest(0,coalesce(nullif(r.details->>'mistakes','')::integer,0))),0)::bigint as errors,
      coalesce(sum(greatest(0,coalesce(nullif(r.details->>'hintsUsed','')::integer,0))),0)::bigint as hints,
      avg(nullif(r.details->>'durationSeconds','')::numeric) as average_seconds
    from public.pokemon_daily_game_results r
    join public.profiles pr on pr.id=r.user_id
    where r.game_mode=p_game_mode
      and pr.status='APPROVED'
      and pr.username is not null
      and (
        (p_period='daily' and r.challenge_date=(now() at time zone 'Europe/Rome')::date)
        or
        (p_period='weekly' and r.challenge_date >= date_trunc('week',now() at time zone 'Europe/Rome')::date
          and r.challenge_date <= (now() at time zone 'Europe/Rome')::date)
      )
    group by pr.username
  ), ranked as (
    select t.*,
      row_number() over(order by
        t.wins desc,
        case when p_game_mode='CONNECTIONS' then t.errors end asc nulls last,
        case when p_game_mode='CONNECTIONS' then t.hints end asc nulls last,
        t.total_xp desc,
        t.games_played desc,
        t.username asc
      ) as rank_position
    from totals t
  )
  select ranked.username,ranked.wins,ranked.total_xp,ranked.games_played,
    ranked.errors,ranked.hints,ranked.average_seconds,ranked.rank_position
  from ranked
  order by ranked.rank_position
  limit 100;
end;
$function$;
revoke all on function public.renqd_pokemon_daily_leaderboard_v2(text,text) from public, anon;
grant execute on function public.renqd_pokemon_daily_leaderboard_v2(text,text) to authenticated;
