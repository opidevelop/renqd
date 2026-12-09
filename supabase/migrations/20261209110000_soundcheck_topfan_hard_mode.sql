begin;

alter table private.soundcheck_participants
  add column if not exists answer_attempts jsonb not null default '{}'::jsonb;

create or replace function private.soundcheck_normalize_answer(p_text text)
returns text
language sql
immutable
set search_path=''
as $function$
  select btrim(regexp_replace(
    replace(replace(lower(translate(coalesce(p_text,''),'àáâãäåèéêëìíîïòóôõöùúûüýÿçñ','aaaaaaeeeeiiiiooooouuuuyycn')),'''',''),'’',''),
    '[^a-z0-9]+',' ','g'
  ));
$function$;

create or replace function private.soundcheck_levenshtein(p_left text,p_right text)
returns integer
language plpgsql
immutable
set search_path=''
as $function$
declare
  v_left text:=coalesce(p_left,''); v_right text:=coalesce(p_right,'');
  v_left_len integer:=char_length(coalesce(p_left,'')); v_right_len integer:=char_length(coalesce(p_right,''));
  v_prev integer[]; v_curr integer[]; v_i integer; v_j integer; v_cost integer;
begin
  if v_left_len=0 then return v_right_len; end if;
  if v_right_len=0 then return v_left_len; end if;
  select array_agg(n order by n) into v_prev from generate_series(0,v_right_len) n;
  for v_i in 1..v_left_len loop
    v_curr:=array[v_i];
    for v_j in 1..v_right_len loop
      v_cost:=case when substr(v_left,v_i,1)=substr(v_right,v_j,1) then 0 else 1 end;
      v_curr:=array_append(v_curr,least(v_curr[v_j]+1,v_prev[v_j+1]+1,v_prev[v_j]+v_cost));
    end loop;
    v_prev:=v_curr;
  end loop;
  return v_prev[v_right_len+1];
end;
$function$;

drop function if exists public.renqd_soundcheck_answer(uuid,text,text);
CREATE OR REPLACE FUNCTION public.renqd_soundcheck_answer(p_session_id uuid, p_choice_id text, p_action text DEFAULT 'ANSWER'::text, p_points_multiplier numeric DEFAULT 1.0)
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
  if p_points_multiplier<0.1 or p_points_multiplier>1.0 then raise exception 'Moltiplicatore punti non valido' using errcode='22023'; end if;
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
    v_points:=round((1+v_speed)*v_multiplier*p_points_multiplier,2);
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
      'artistName',v_question->>'artistName','genre',v_question->>'genre','elapsedSeconds',round(v_elapsed,2),'timerSeconds',v_timer,'speedBonus',v_speed,'choiceId',p_choice_id,'action',p_action,'pointsMultiplier',p_points_multiplier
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

create or replace function public.renqd_soundcheck_answer_text(p_session_id uuid,p_answer text)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_user uuid:=auth.uid();
  v_session private.soundcheck_sessions%rowtype;
  v_part private.soundcheck_participants%rowtype;
  v_idx integer;
  v_question jsonb;
  v_target text;
  v_input text;
  v_distance integer;
  v_allowed integer;
  v_attempts integer;
  v_key text;
  v_timer integer;
  v_started timestamptz;
  v_result jsonb;
begin
  if v_user is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode='42501';
  end if;
  if nullif(btrim(coalesce(p_answer,'')),'') is null then
    raise exception 'Inserisci il titolo del brano' using errcode='22023';
  end if;
  select * into v_session from private.soundcheck_sessions where id=p_session_id for update;
  if not found or v_session.status<>'ACTIVE' then
    raise exception 'Partita non attiva' using errcode='P0002';
  end if;
  if upper(coalesce(v_session.config->>'difficulty',''))<>'HARD' then
    raise exception 'La risposta digitata è disponibile solo in modalità Hard' using errcode='22023';
  end if;
  select * into v_part from private.soundcheck_participants
    where session_id=p_session_id and user_id=v_user and is_active for update;
  if not found or v_part.status<>'ACTIVE' then
    raise exception 'Partecipante non attivo' using errcode='42501';
  end if;
  v_idx:=case when v_session.game_type='BATTLE_ROYALE' then v_session.current_question else v_part.current_question end;
  if v_idx>=jsonb_array_length(v_session.questions) then return jsonb_build_object('status','COMPLETED'); end if;
  if exists(select 1 from jsonb_array_elements(v_part.answers) a where (a->>'questionIndex')::integer=v_idx) then
    return jsonb_build_object('status','ALREADY_ANSWERED');
  end if;
  v_question:=v_session.questions->v_idx;
  v_timer:=coalesce((v_question->>'timerSeconds')::integer,0);
  v_started:=case when v_session.game_type='BATTLE_ROYALE' then v_session.question_started_at else v_part.question_started_at end;
  if v_timer>0 and v_started is not null and now()>=v_started+make_interval(secs=>v_timer) then
    return public.renqd_soundcheck_answer(p_session_id,'','SKIP',1.0);
  end if;
  v_target:=private.soundcheck_normalize_answer(v_question->>'title');
  v_input:=private.soundcheck_normalize_answer(p_answer);
  v_distance:=private.soundcheck_levenshtein(v_target,v_input);
  v_allowed:=case when char_length(v_target)<5 then 0 when char_length(v_target)<=9 then 1 else 2 end;
  v_key:=v_idx::text;
  v_attempts:=coalesce((v_part.answer_attempts->>v_key)::integer,0);
  if v_distance>v_allowed then
    update private.soundcheck_participants
      set wrong_count=wrong_count+1,
          current_combo=0,
          answer_attempts=jsonb_set(coalesce(answer_attempts,'{}'::jsonb),array[v_key],to_jsonb(v_attempts+1),true),
          last_seen_at=now()
      where id=v_part.id;
    return jsonb_build_object('status','TRY_AGAIN','correct',false,'attempts',v_attempts+1);
  end if;
  update private.soundcheck_participants
    set answer_attempts=coalesce(answer_attempts,'{}'::jsonb)-v_key,
        last_seen_at=now()
    where id=v_part.id;
  v_result:=public.renqd_soundcheck_answer(
    p_session_id,
    v_question->>'correctChoiceId',
    'ANSWER',
    case when v_attempts>0 then 0.75 else 1.0 end
  );
  return v_result||jsonb_build_object('typoAttempts',v_attempts);
end;
$function$;

CREATE OR REPLACE FUNCTION public.renqd_soundcheck_get_state(p_session_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid:=auth.uid(); v_session private.soundcheck_sessions%rowtype; v_part private.soundcheck_participants%rowtype;
  v_idx integer; v_question jsonb; v_timer integer; v_started timestamptz; v_seconds numeric; v_players jsonb;
  v_answered boolean; v_total integer; v_pct numeric; v_tier text; v_max_possible numeric; v_attempted integer;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  perform private.soundcheck_cleanup_stale_sessions();
  select * into v_session from private.soundcheck_sessions where id=p_session_id;
  if not found then raise exception 'Partita non trovata' using errcode='P0002'; end if;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=v_user and is_active;
  if not found then raise exception 'Non fai parte della partita' using errcode='42501'; end if;
  update private.soundcheck_participants set last_seen_at=now() where id=v_part.id;
  v_total:=jsonb_array_length(v_session.questions);
  v_idx:=case when v_session.game_type='BATTLE_ROYALE' then v_session.current_question else v_part.current_question end;
  if v_session.status='ACTIVE' and v_idx<v_total then
    v_question:=v_session.questions->v_idx;
    v_timer:=coalesce((v_question->>'timerSeconds')::integer,0);
    v_started:=case when v_session.game_type='BATTLE_ROYALE' then v_session.question_started_at else v_part.question_started_at end;
    if v_timer>0 and v_started is not null and now()>=v_started+make_interval(secs=>v_timer) then
      if v_session.game_type='BATTLE_ROYALE' then
        update private.soundcheck_sessions set current_question=current_question+1,question_started_at=now() where id=p_session_id;
        v_idx:=v_idx+1;
        if v_idx>=v_total then
          update private.soundcheck_sessions set status='COMPLETED',completed_at=now() where id=p_session_id;
          update private.soundcheck_participants set status='COMPLETED',completed_at=coalesce(completed_at,now()) where session_id=p_session_id and is_active;
          for v_part in select * from private.soundcheck_participants where session_id=p_session_id and is_active loop perform private.soundcheck_record_result(p_session_id,v_part.user_id); end loop;
        end if;
      else
        update private.soundcheck_participants set current_question=current_question+1,question_started_at=now() where id=v_part.id;
        v_idx:=v_idx+1;
        if v_idx>=v_total then
          update private.soundcheck_participants set status='COMPLETED',completed_at=now() where id=v_part.id;
          perform private.soundcheck_record_result(p_session_id,v_user);
          if not exists(select 1 from private.soundcheck_participants where session_id=p_session_id and is_active and status<>'COMPLETED') then
            update private.soundcheck_sessions set status='COMPLETED',completed_at=now() where id=p_session_id;
          end if;
        end if;
      end if;
      select * into v_session from private.soundcheck_sessions where id=p_session_id;
      select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=v_user;
      v_idx:=case when v_session.game_type='BATTLE_ROYALE' then v_session.current_question else v_part.current_question end;
    end if;
  end if;
  v_answered:=exists(select 1 from jsonb_array_elements(v_part.answers) a where (a->>'questionIndex')::integer=v_idx);
  v_question:=case when v_session.status='ACTIVE' and v_idx<v_total then (v_session.questions->v_idx)-'correctChoiceId'-'sourceId'-'popularityRank' else null end;
  if v_question is not null and upper(coalesce(v_session.config->>'difficulty',''))='HARD' then
    v_question:=v_question-'title'-'choices';
  end if;
  v_timer:=coalesce((v_question->>'timerSeconds')::integer,0);
  v_started:=case when v_session.game_type='BATTLE_ROYALE' then v_session.question_started_at else v_part.question_started_at end;
  v_seconds:=case when v_timer>0 and v_started is not null then greatest(0,v_timer-extract(epoch from (now()-v_started))) else 0 end;
  select coalesce(jsonb_agg(jsonb_build_object(
    'userId',p.user_id,'displayName',coalesce(pp.display_name,pp.username,'Giocatore'),
    'username',pp.username,'score',p.score,'correct',p.correct_count,'wrong',p.wrong_count,
    'skipped',p.skipped_count,'combo',p.current_combo,'bestCombo',p.best_combo,'status',p.status,
    'currentQuestion',case when v_session.game_type='BATTLE_ROYALE' then v_session.current_question else p.current_question end
  ) order by p.score desc,p.joined_at asc),'[]'::jsonb)
  into v_players
  from private.soundcheck_participants p left join public.public_profiles pp on pp.user_id=p.user_id
  where p.session_id=p_session_id and p.is_active;
  v_attempted:=greatest(v_idx,jsonb_array_length(v_part.answers));
  if v_session.status<>'ACTIVE' or v_part.status='COMPLETED' then v_attempted:=v_total; end if;
  select coalesce(sum((1 + case when coalesce((q.question->>'timerSeconds')::integer,0)>0
      and coalesce((v_session.config->>'speedBonus')::boolean,true) then 0.5 else 0 end)
      * case when coalesce((v_session.config->>'comboMultipliers')::boolean,true) then 2 else 1 end),0)
  into v_max_possible from jsonb_array_elements(v_session.questions) with ordinality q(question,ordinality)
  where q.ordinality<=v_attempted;
  v_pct:=case when v_max_possible>0 then greatest(0,least(100,round(v_part.score/v_max_possible*100,2))) else 0 end;
  v_tier:=case
    when v_part.correct_count=v_total and v_part.wrong_count=0 and v_part.skipped_count=0 then 'FAN_NUMBER_1'
    when v_pct>=99.9 then 'TOP_0_1'
    when v_pct>=99 then 'TOP_1'
    else 'TOP_'||greatest(1,least(100,ceil(100-v_pct)::integer))::text
  end;
  return jsonb_build_object(
    'session',jsonb_build_object('id',v_session.id,'ownerId',v_session.owner_id,'mode',v_session.mode,'gameType',v_session.game_type,'status',v_session.status,'currentQuestion',v_idx,'totalQuestions',v_total,'config',v_session.config),
    'participant',jsonb_build_object('userId',v_part.user_id,'score',v_part.score,'correct',v_part.correct_count,'wrong',v_part.wrong_count,'skipped',v_part.skipped_count,'combo',v_part.current_combo,'bestCombo',v_part.best_combo,'answered',v_answered,'status',v_part.status,'normalizedScore',v_pct,'tier',v_tier,'answerAttempts',coalesce((v_part.answer_attempts->>v_idx::text)::integer,0)),
    'question',v_question,'secondsRemaining',round(v_seconds,1),'participants',v_players
  );
end;
$function$;

revoke all on function private.soundcheck_normalize_answer(text) from public, anon, authenticated;
revoke all on function private.soundcheck_levenshtein(text,text) from public, anon, authenticated;
revoke all on function public.renqd_soundcheck_answer(uuid,text,text,numeric) from public, anon;
grant execute on function public.renqd_soundcheck_answer(uuid,text,text,numeric) to authenticated;
revoke all on function public.renqd_soundcheck_answer_text(uuid,text) from public, anon;
grant execute on function public.renqd_soundcheck_answer_text(uuid,text) to authenticated;

commit;
