begin;
create table if not exists private.soundcheck_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_code text not null check (achievement_code in ('PERFECT_SCORE','SPEED_DEMON','NO_MISTAKES','DISCOGRAPHY_MASTER','STREAK_MASTER','ULTIMATE_FAN','FIRST_CHALLENGE','ARTIST_COLLECTOR')),
  unlocked_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  primary key(user_id,achievement_code)
);
alter table private.soundcheck_achievements enable row level security;
alter table private.soundcheck_achievements force row level security;
revoke all on private.soundcheck_achievements from anon,authenticated;
create index if not exists soundcheck_achievements_user_idx on private.soundcheck_achievements(user_id,unlocked_at);
CREATE OR REPLACE FUNCTION private.soundcheck_unlock_achievements(p_session_id uuid, p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_session private.soundcheck_sessions%rowtype;
  v_part private.soundcheck_participants%rowtype;
  v_total integer;
  v_timed_correct integer;
  v_fast_correct integer;
  v_matches integer;
  v_artist_count integer;
  v_metadata jsonb;
begin
  select * into v_session from private.soundcheck_sessions where id=p_session_id;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=p_user_id;
  if not found or v_session.id is null then return; end if;
  v_total:=jsonb_array_length(v_session.questions);
  v_metadata:=jsonb_build_object('sessionId',p_session_id,'mode',v_session.mode,'score',v_part.score,
    'correct',v_part.correct_count,'wrong',v_part.wrong_count,'skipped',v_part.skipped_count,'bestCombo',v_part.best_combo,'questionCount',v_total);

  select count(*) filter(where coalesce((a->>'correct')::boolean,false) and coalesce((a->>'timerSeconds')::integer,0)>0),
         count(*) filter(where coalesce((a->>'correct')::boolean,false) and coalesce((a->>'timerSeconds')::integer,0)>0 and coalesce((a->>'speedBonus')::numeric,0)>=0.4)
  into v_timed_correct,v_fast_correct
  from jsonb_array_elements(v_part.answers) a;

  if v_part.correct_count=v_total and v_part.wrong_count=0 and v_part.skipped_count=0 then
    insert into private.soundcheck_achievements(user_id,achievement_code,metadata) values(p_user_id,'PERFECT_SCORE',v_metadata) on conflict do nothing;
  end if;
  if v_part.wrong_count=0 then
    insert into private.soundcheck_achievements(user_id,achievement_code,metadata) values(p_user_id,'NO_MISTAKES',v_metadata) on conflict do nothing;
  end if;
  if v_timed_correct>=5 and v_fast_correct>=ceil(v_timed_correct*0.8) then
    insert into private.soundcheck_achievements(user_id,achievement_code,metadata) values(p_user_id,'SPEED_DEMON',v_metadata||jsonb_build_object('fastTimedAnswers',v_fast_correct,'timedCorrectAnswers',v_timed_correct)) on conflict do nothing;
  end if;
  if v_part.best_combo>=10 then
    insert into private.soundcheck_achievements(user_id,achievement_code,metadata) values(p_user_id,'STREAK_MASTER',v_metadata) on conflict do nothing;
  end if;
  if v_session.mode='TOP_FAN' and v_total>=20 and v_part.correct_count>=ceil(v_total*0.9) and v_part.wrong_count=0 and v_part.skipped_count=0 then
    insert into private.soundcheck_achievements(user_id,achievement_code,metadata) values(p_user_id,'DISCOGRAPHY_MASTER',v_metadata) on conflict do nothing;
  end if;
  if v_session.mode='TOP_FAN' and v_total>=20 and v_part.correct_count=v_total and v_part.wrong_count=0 and v_part.skipped_count=0 and v_part.best_combo>=10 then
    insert into private.soundcheck_achievements(user_id,achievement_code,metadata) values(p_user_id,'ULTIMATE_FAN',v_metadata) on conflict do nothing;
  end if;

  select coalesce(sum(matches_played),0) into v_matches from private.soundcheck_user_stats where user_id=p_user_id;
  if v_matches=1 then
    insert into private.soundcheck_achievements(user_id,achievement_code,metadata) values(p_user_id,'FIRST_CHALLENGE',v_metadata) on conflict do nothing;
  end if;

  select count(*) into v_artist_count from private.soundcheck_artist_badges where user_id=p_user_id;
  if v_artist_count>=10 then
    insert into private.soundcheck_achievements(user_id,achievement_code,metadata) values(p_user_id,'ARTIST_COLLECTOR',jsonb_build_object('artistCount',v_artist_count)) on conflict do nothing;
  end if;
end;
$function$;
CREATE OR REPLACE FUNCTION public.renqd_soundcheck_get_profile_achievements(p_username text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid:=auth.uid(); v_target uuid; v_private boolean; v_result jsonb;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select pp.user_id,coalesce(pp.is_private,false) into v_target,v_private
  from public.public_profiles pp join public.profiles p on p.id=pp.user_id and p.status='APPROVED'
  where lower(pp.username)=lower(trim(p_username));
  if v_target is null or (v_private and v_target<>v_user) then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object('code',achievement_code,'unlockedAt',unlocked_at,'metadata',metadata) order by unlocked_at),'[]'::jsonb)
  into v_result from private.soundcheck_achievements where user_id=v_target;
  return v_result;
end;
$function$;
CREATE OR REPLACE FUNCTION private.soundcheck_record_result(p_session_id uuid, p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_session private.soundcheck_sessions%rowtype;
  v_part private.soundcheck_participants%rowtype;
  v_max_possible numeric;
  v_normalized numeric;
  v_tier text;
  v_genre text;
begin
  select * into v_session from private.soundcheck_sessions where id=p_session_id;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=p_user_id;
  if not found or v_session.id is null then return; end if;
  select coalesce(sum((1 + case when coalesce((q->>'timerSeconds')::integer,0)>0
      and coalesce((v_session.config->>'speedBonus')::boolean,true) then 0.5 else 0 end)
      * case when coalesce((v_session.config->>'comboMultipliers')::boolean,true) then 2 else 1 end),0)
  into v_max_possible from jsonb_array_elements(v_session.questions) q;
  v_normalized := case when v_max_possible>0
    then greatest(0,least(100,round(v_part.score/v_max_possible*100,2))) else 0 end;
  v_tier := case when v_normalized>=99 then 'TOP 0.01%' when v_normalized>=97 then 'TOP 0.1%' when v_normalized>=93 then 'TOP 1%' when v_normalized>=85 then 'TOP 5%' when v_normalized>=75 then 'TOP 10%' when v_normalized>=60 then 'TOP 25%' when v_normalized>=45 then 'TOP 50%' else 'IN CRESCITA' end;
  insert into private.soundcheck_results(session_id,user_id,mode,game_type,score,correct_count,wrong_count,skipped_count,best_combo,normalized_score,tier,result_snapshot)
  values(p_session_id,p_user_id,v_session.mode,v_session.game_type,v_part.score,v_part.correct_count,v_part.wrong_count,v_part.skipped_count,v_part.best_combo,
    case when v_session.mode='TOP_FAN' then v_normalized else null end,
    case when v_session.mode='TOP_FAN' then v_tier else null end,
    jsonb_build_object('questionCount',jsonb_array_length(v_session.questions),'score',v_part.score,'correct',v_part.correct_count,'wrong',v_part.wrong_count,'skipped',v_part.skipped_count,'bestCombo',v_part.best_combo,'normalizedScore',v_normalized,'tier',v_tier))
  on conflict(session_id,user_id) do nothing;
  if not found then return; end if;
  insert into private.soundcheck_user_stats(user_id,mode,matches_played,total_score,best_score,correct_count,wrong_count,skipped_count,best_combo,updated_at)
  values(p_user_id,v_session.mode,1,v_part.score,v_part.score,v_part.correct_count,v_part.wrong_count,v_part.skipped_count,v_part.best_combo,now())
  on conflict(user_id,mode) do update set
    matches_played=private.soundcheck_user_stats.matches_played+1,
    total_score=private.soundcheck_user_stats.total_score+excluded.total_score,
    best_score=greatest(private.soundcheck_user_stats.best_score,excluded.best_score),
    correct_count=private.soundcheck_user_stats.correct_count+excluded.correct_count,
    wrong_count=private.soundcheck_user_stats.wrong_count+excluded.wrong_count,
    skipped_count=private.soundcheck_user_stats.skipped_count+excluded.skipped_count,
    best_combo=greatest(private.soundcheck_user_stats.best_combo,excluded.best_combo),
    updated_at=now();
  for v_genre in
    select distinct genre from (
      select nullif(a->>'genre','') as genre from jsonb_array_elements(v_part.answers) a
      union all
      select value as genre from jsonb_array_elements_text(
        case when jsonb_typeof(v_session.config->'genres')='array' then v_session.config->'genres' else '[]'::jsonb end
      )
    ) selected_genres where genre is not null
  loop
    insert into private.soundcheck_favourite_genres(user_id,genre,matches_selected,updated_at)
    values(p_user_id,v_genre,1,now())
    on conflict(user_id,genre) do update set matches_selected=private.soundcheck_favourite_genres.matches_selected+1,updated_at=now();
  end loop;
  perform private.soundcheck_store_artist_badges(p_session_id,p_user_id);
  perform private.soundcheck_unlock_achievements(p_session_id,p_user_id);
end;
$function$;
revoke all on function private.soundcheck_unlock_achievements(uuid,uuid) from public,anon,authenticated;
revoke all on function private.soundcheck_record_result(uuid,uuid) from public,anon,authenticated;
revoke all on function public.renqd_soundcheck_get_profile_achievements(text) from public,anon;
grant execute on function public.renqd_soundcheck_get_profile_achievements(text) to authenticated;
commit;