begin;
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
    answers=answers||jsonb_build_array(jsonb_build_object(
      'questionIndex',v_idx,'correct',v_correct,'points',v_points,'artistId',v_question->>'artistId',
      'artistName',v_question->>'artistName','genre',v_question->>'genre','choiceId',p_choice_id,'action',p_action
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
CREATE OR REPLACE FUNCTION private.soundcheck_record_result(p_session_id uuid, p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_session private.soundcheck_sessions%rowtype;
  v_part private.soundcheck_participants%rowtype;
  v_max_per_question numeric;
  v_normalized numeric;
  v_tier text;
  v_genre text;
begin
  select * into v_session from private.soundcheck_sessions where id=p_session_id;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=p_user_id;
  if not found or v_session.id is null then return; end if;
  v_max_per_question := (1 + case when coalesce((v_session.config->>'speedBonus')::boolean,true) then 0.5 else 0 end)
    * case when coalesce((v_session.config->>'comboMultipliers')::boolean,true) then 2 else 1 end;
  v_normalized := case when jsonb_array_length(v_session.questions)>0 and v_max_per_question>0
    then greatest(0,least(100,round(v_part.score/(jsonb_array_length(v_session.questions)*v_max_per_question)*100,2))) else 0 end;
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
end;
$function$;
commit;