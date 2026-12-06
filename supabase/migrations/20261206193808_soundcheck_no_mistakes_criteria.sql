begin;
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
  if v_part.correct_count>0 and v_part.wrong_count=0 then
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
commit;
