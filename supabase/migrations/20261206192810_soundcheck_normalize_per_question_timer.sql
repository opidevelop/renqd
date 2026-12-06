begin;
CREATE OR REPLACE FUNCTION private.soundcheck_store_artist_badges(p_session_id uuid, p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_session private.soundcheck_sessions%rowtype;
  v_part private.soundcheck_participants%rowtype;
  v_artist record;
  v_max_possible numeric;
  v_pct numeric;
  v_tier text;
begin
  select * into v_session from private.soundcheck_sessions where id=p_session_id;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=p_user_id;
  if not found or v_session.mode<>'TOP_FAN' then return; end if;
  for v_artist in
    select a->>'artistId' as artist_id,
           coalesce(a->>'artistName','Artista') as artist_name,
           count(*)::numeric as question_count,
           coalesce(sum((a->>'points')::numeric),0) as earned,
           coalesce(sum((1 + case when coalesce((q.question->>'timerSeconds')::integer,0)>0
             and coalesce((v_session.config->>'speedBonus')::boolean,true) then 0.5 else 0 end)
             * case when coalesce((v_session.config->>'comboMultipliers')::boolean,true) then 2 else 1 end),0) as max_possible
    from jsonb_array_elements(v_part.answers) a
    left join lateral (select v_session.questions->((a->>'questionIndex')::integer) as question) q on true
    where nullif(a->>'artistId','') is not null
    group by a->>'artistId',coalesce(a->>'artistName','Artista')
  loop
    v_pct := case when v_artist.question_count>0 and v_artist.max_possible>0
      then greatest(0,least(100,round(v_artist.earned/v_artist.max_possible*100,2)))
      else 0 end;
    v_tier := case
      when v_pct>=99 then 'TOP_0_01'
      when v_pct>=97 then 'TOP_0_1'
      when v_pct>=93 then 'TOP_1'
      when v_pct>=85 then 'TOP_5'
      when v_pct>=75 then 'TOP_10'
      when v_pct>=60 then 'TOP_25'
      when v_pct>=45 then 'TOP_50'
      else 'RISING' end;
    insert into private.soundcheck_artist_badges(user_id,artist_id,artist_name,tier,normalized_score,best_score,matches_played,updated_at)
    values(p_user_id,v_artist.artist_id,v_artist.artist_name,v_tier,v_pct,v_artist.earned,1,now())
    on conflict(user_id,artist_id) do update set
      artist_name=excluded.artist_name,
      tier=case when excluded.normalized_score>=private.soundcheck_artist_badges.normalized_score then excluded.tier else private.soundcheck_artist_badges.tier end,
      normalized_score=greatest(private.soundcheck_artist_badges.normalized_score,excluded.normalized_score),
      best_score=greatest(private.soundcheck_artist_badges.best_score,excluded.best_score),
      matches_played=private.soundcheck_artist_badges.matches_played+1,
      updated_at=now();
  end loop;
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
  v_answered boolean; v_total integer; v_pct numeric; v_tier text; v_max_possible numeric;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select * into v_session from private.soundcheck_sessions where id=p_session_id;
  if not found then raise exception 'Partita non trovata' using errcode='P0002'; end if;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=v_user and is_active;
  if not found then raise exception 'Non fai parte della partita' using errcode='42501'; end if;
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
  select coalesce(sum((1 + case when coalesce((q->>'timerSeconds')::integer,0)>0
      and coalesce((v_session.config->>'speedBonus')::boolean,true) then 0.5 else 0 end)
      * case when coalesce((v_session.config->>'comboMultipliers')::boolean,true) then 2 else 1 end),0)
  into v_max_possible from jsonb_array_elements(v_session.questions) q;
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