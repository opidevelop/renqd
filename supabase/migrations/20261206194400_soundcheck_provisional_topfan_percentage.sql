begin;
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
  v_tier:=case when v_pct>=99 then 'TOP 0.01%' when v_pct>=97 then 'TOP 0.1%' when v_pct>=93 then 'TOP 1%' when v_pct>=85 then 'TOP 5%' when v_pct>=75 then 'TOP 10%' when v_pct>=60 then 'TOP 25%' when v_pct>=45 then 'TOP 50%' else 'IN CRESCITA' end;
  return jsonb_build_object(
    'session',jsonb_build_object('id',v_session.id,'ownerId',v_session.owner_id,'mode',v_session.mode,'gameType',v_session.game_type,'status',v_session.status,'currentQuestion',v_idx,'totalQuestions',v_total,'config',v_session.config),
    'participant',jsonb_build_object('userId',v_part.user_id,'score',v_part.score,'correct',v_part.correct_count,'wrong',v_part.wrong_count,'skipped',v_part.skipped_count,'combo',v_part.current_combo,'bestCombo',v_part.best_combo,'answered',v_answered,'status',v_part.status,'normalizedScore',v_pct,'tier',v_tier),
    'question',v_question,'secondsRemaining',round(v_seconds,1),'participants',v_players
  );
end;
$function$;
commit;
