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

CREATE OR REPLACE FUNCTION public.renqd_soundcheck_answer(p_session_id uuid, p_choice_id text, p_action text DEFAULT 'ANSWER'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid:=auth.uid(); v_session private.soundcheck_sessions%rowtype; v_part private.soundcheck_participants%rowtype;
  v_idx integer; v_question jsonb; v_correct boolean; v_timer integer; v_started timestamptz; v_elapsed numeric;
  v_combo integer; v_multiplier numeric:=1; v_speed numeric:=0; v_points numeric:=0; v_reveal jsonb;
  v_answered_count integer; v_active_count integer; v_total integer; v_finished boolean:=false;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  perform private.soundcheck_cleanup_stale_sessions();
  if p_action not in ('ANSWER','SKIP') then raise exception 'Azione non valida' using errcode='22023'; end if;
  select * into v_session from private.soundcheck_sessions where id=p_session_id for update;
  if not found or v_session.status<>'ACTIVE' then raise exception 'Partita non attiva' using errcode='P0002'; end if;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=v_user and is_active for update;
  if not found or v_part.status<>'ACTIVE' then raise exception 'Partecipante non attivo' using errcode='42501'; end if;
  v_total:=jsonb_array_length(v_session.questions);
  v_idx:=case when v_session.game_type='BATTLE_ROYALE' then v_session.current_question else v_part.current_question end;
  if v_idx>=v_total then return jsonb_build_object('status','COMPLETED'); end if;
  if exists(select 1 from jsonb_array_elements(v_part.answers) a where (a->>'questionIndex')::integer=v_idx) then return jsonb_build_object('status','ALREADY_ANSWERED'); end if;
  v_question:=v_session.questions->v_idx;
  v_timer:=coalesce((v_question->>'timerSeconds')::integer,0);
  v_started:=case when v_session.game_type='BATTLE_ROYALE' then v_session.question_started_at else v_part.question_started_at end;
  v_elapsed:=case when v_started is null then 0 else extract(epoch from (now()-v_started)) end;
  if v_timer>0 and v_elapsed>=v_timer then
    if v_session.game_type='BATTLE_ROYALE' then
      update private.soundcheck_sessions set current_question=current_question+1,question_started_at=now() where id=p_session_id;
      if v_idx+1>=v_total then
        update private.soundcheck_sessions set status='COMPLETED',completed_at=now() where id=p_session_id;
        update private.soundcheck_participants set status='COMPLETED',completed_at=coalesce(completed_at,now()) where session_id=p_session_id and is_active;
        for v_part in select * from private.soundcheck_participants where session_id=p_session_id and is_active loop perform private.soundcheck_record_result(p_session_id,v_part.user_id); end loop;
      end if;
    else
      update private.soundcheck_participants set current_question=current_question+1,question_started_at=now() where id=v_part.id;
      if v_idx+1>=v_total then
        update private.soundcheck_participants set status='COMPLETED',completed_at=now() where id=v_part.id;
        perform private.soundcheck_record_result(p_session_id,v_user);
      end if;
    end if;
    return jsonb_build_object('status','TIME_EXPIRED');
  end if;
  if p_action='ANSWER' and not exists(select 1 from jsonb_array_elements(v_question->'choices') c where c->>'id'=p_choice_id) then raise exception 'Risposta non valida' using errcode='22023'; end if;
  v_correct:=p_action='ANSWER' and p_choice_id=v_question->>'correctChoiceId';
  if v_correct then
    v_combo:=v_part.current_combo+1;
    if coalesce((v_session.config->>'speedBonus')::boolean,true) and v_timer>0 then v_speed:=0.5*greatest(0,least(1,(v_timer-v_elapsed)/v_timer)); end if;
    if coalesce((v_session.config->>'comboMultipliers')::boolean,true) then
      v_multiplier:=case when v_combo>=10 then 2 when v_combo>=7 then 1.75 when v_combo>=5 then 1.5 when v_combo>=3 then 1.25 else 1 end;
    end if;
    v_points:=round((1+v_speed)*v_multiplier,2);
  else
    v_combo:=0;
    if p_action='SKIP' and coalesce((v_session.config->>'skipPenalty')::boolean,true) then v_points:=-0.5;
    elsif p_action='ANSWER' and coalesce((v_session.config->>'wrongPenalty')::boolean,true) then v_points:=-0.25; end if;
  end if;
  v_reveal:=v_question-'correctChoiceId'-'sourceId'-'popularityRank';
  update private.soundcheck_participants set
    score=score+v_points,current_combo=v_combo,best_combo=greatest(best_combo,v_combo),
    correct_count=correct_count+case when v_correct then 1 else 0 end,
    wrong_count=wrong_count+case when p_action='ANSWER' and not v_correct then 1 else 0 end,
    skipped_count=skipped_count+case when p_action='SKIP' then 1 else 0 end,
    last_seen_at=now(),answers=answers||jsonb_build_array(jsonb_build_object(
      'questionIndex',v_idx,'correct',v_correct,'points',v_points,'timerSeconds',v_timer,'speedBonus',v_speed,'artistId',v_question->>'artistId',
      'artistName',v_question->>'artistName','genre',v_question->>'genre','elapsedSeconds',round(v_elapsed,2),'timerSeconds',v_timer,'speedBonus',v_speed,'choiceId',p_choice_id,'action',p_action
    ))
  where id=v_part.id returning * into v_part;

  if v_session.game_type='BATTLE_ROYALE' then
    if v_correct then
      update private.soundcheck_sessions set current_question=current_question+1,question_started_at=now() where id=p_session_id;
    else
      select count(*) into v_active_count from private.soundcheck_participants where session_id=p_session_id and is_active and status='ACTIVE';
      select count(*) into v_answered_count from private.soundcheck_participants p
      where p.session_id=p_session_id and p.is_active and p.status='ACTIVE'
      and exists(select 1 from jsonb_array_elements(p.answers) a where (a->>'questionIndex')::integer=v_idx);
      if v_answered_count>=v_active_count then update private.soundcheck_sessions set current_question=current_question+1,question_started_at=now() where id=p_session_id; end if;
    end if;
    if v_idx+1>=v_total and (v_correct or v_answered_count>=v_active_count) then
      update private.soundcheck_sessions set status='COMPLETED',completed_at=now() where id=p_session_id;
      update private.soundcheck_participants set status='COMPLETED',completed_at=coalesce(completed_at,now()) where session_id=p_session_id and is_active;
      for v_part in select * from private.soundcheck_participants where session_id=p_session_id and is_active loop perform private.soundcheck_record_result(p_session_id,v_part.user_id); end loop;
      v_finished:=true;
    end if;
  else
    update private.soundcheck_participants set current_question=current_question+1,question_started_at=now() where id=v_part.id;
    if v_idx+1>=v_total then
      update private.soundcheck_participants set status='COMPLETED',completed_at=now() where id=v_part.id;
      perform private.soundcheck_record_result(p_session_id,v_user);
      v_finished:=true;
      if not exists(select 1 from private.soundcheck_participants where session_id=p_session_id and is_active and status='ACTIVE') then
        update private.soundcheck_sessions set status='COMPLETED',completed_at=now() where id=p_session_id;
      end if;
    end if;
  end if;
  return jsonb_build_object(
    'status',case when v_correct then 'CORRECT' else case when p_action='SKIP' then 'SKIPPED' else 'WRONG' end end,
    'correct',v_correct,'points',v_points,'score',v_part.score,'combo',v_part.current_combo,
    'bestCombo',v_part.best_combo,'correctChoiceId',v_question->>'correctChoiceId',
    'reveal',v_reveal,'finished',v_finished,'questionIndex',v_idx
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.renqd_soundcheck_get_my_stats()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid:=auth.uid();
  v_modes jsonb;
  v_genres jsonb;
  v_results jsonb;
  v_achievements jsonb;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('mode',mode,'matchesPlayed',matches_played,'totalScore',total_score,'bestScore',best_score,'correct',correct_count,'wrong',wrong_count,'skipped',skipped_count,'bestCombo',best_combo) order by mode),'[]'::jsonb)
  into v_modes from private.soundcheck_user_stats where user_id=v_user;
  select coalesce(jsonb_agg(jsonb_build_object('genre',genre,'matchesSelected',matches_selected) order by matches_selected desc,genre),'[]'::jsonb)
  into v_genres from private.soundcheck_favourite_genres where user_id=v_user;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'mode',mode,'gameType',game_type,'score',score,'correct',correct_count,'wrong',wrong_count,'skipped',skipped_count,'bestCombo',best_combo,'normalizedScore',normalized_score,'tier',tier,'createdAt',created_at) order by created_at desc),'[]'::jsonb)
  into v_results from (select * from private.soundcheck_results where user_id=v_user order by created_at desc limit 20) r;
  select coalesce(jsonb_agg(jsonb_build_object('code',achievement_code,'unlockedAt',unlocked_at,'metadata',metadata) order by unlocked_at),'[]'::jsonb)
  into v_achievements from private.soundcheck_achievements where user_id=v_user;
  return jsonb_build_object('modes',v_modes,'favouriteGenres',v_genres,'recentResults',v_results,'achievements',v_achievements);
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

revoke all on function private.soundcheck_unlock_achievements(uuid,uuid) from public,anon,authenticated;
revoke all on function private.soundcheck_record_result(uuid,uuid) from public,anon,authenticated;
revoke all on function public.renqd_soundcheck_get_my_stats() from public,anon;
grant execute on function public.renqd_soundcheck_get_my_stats() to authenticated;
revoke all on function public.renqd_soundcheck_get_profile_achievements(text) from public,anon;
grant execute on function public.renqd_soundcheck_get_profile_achievements(text) to authenticated;

commit;
