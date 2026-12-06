begin;
drop function if exists public.renqd_soundcheck_create_session(text,text,jsonb,jsonb);
CREATE OR REPLACE FUNCTION public.renqd_soundcheck_create_session(p_owner_id uuid, p_mode text, p_game_type text, p_config jsonb, p_questions jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_status text;
begin
  if p_owner_id is null or not exists(select 1 from public.profiles where id=p_owner_id and status='APPROVED') then
    raise exception 'Account non autorizzato' using errcode='42501';
  end if;
  if p_mode not in ('GUESS_THE_SONG','TOP_FAN') or p_game_type not in ('SOLO','BATTLE_ROYALE','PARALLEL_PLAY') then
    raise exception 'Configurazione non valida' using errcode='22023';
  end if;
  if jsonb_typeof(p_config)<>'object' or jsonb_typeof(p_questions)<>'array'
    or jsonb_array_length(p_questions)<5 or jsonb_array_length(p_questions)>50 then
    raise exception 'La partita deve contenere da 5 a 50 domande' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_array_elements(p_questions) q
    where jsonb_typeof(q->'choices')<>'array' or jsonb_array_length(q->'choices')<>4
      or nullif(q->>'correctChoiceId','') is null) then
    raise exception 'Una o più domande non sono valide' using errcode='22023';
  end if;
  v_id:=gen_random_uuid();
  v_status:=case when p_game_type='SOLO' then 'ACTIVE' else 'LOBBY' end;
  insert into private.soundcheck_sessions(id,owner_id,mode,game_type,status,config,questions,question_started_at,started_at)
  values(v_id,p_owner_id,p_mode,p_game_type,v_status,p_config,p_questions,
    case when v_status='ACTIVE' then now() end,case when v_status='ACTIVE' then now() end);
  insert into private.soundcheck_participants(session_id,user_id,question_started_at,last_seen_at)
  values(v_id,p_owner_id,case when v_status='ACTIVE' then now() end,now());
  return jsonb_build_object('sessionId',v_id,'status',v_status);
end;
$function$;
revoke all on function public.renqd_soundcheck_create_session(uuid,text,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.renqd_soundcheck_create_session(uuid,text,text,jsonb,jsonb) to service_role;
commit;