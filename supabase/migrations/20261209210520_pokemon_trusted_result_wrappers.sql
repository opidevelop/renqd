create or replace function public.renqd_pokemon_record_daily_result_service(
  p_user_id uuid,
  p_game_mode text,
  p_score integer,
  p_completed boolean,
  p_details jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Accesso riservato al server' using errcode='42501';
  end if;
  if p_user_id is null then raise exception 'Utente non valido' using errcode='22023'; end if;
  perform set_config('request.jwt.claim.sub',p_user_id::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',p_user_id::text,'role','authenticated')::text,true);
  return public.renqd_pokemon_record_daily_result(p_game_mode,p_score,p_completed,p_details);
end;
$function$;

create or replace function public.renqd_pokemon_record_daily_red_attempt_service(
  p_user_id uuid,
  p_opponent text,
  p_result text,
  p_turns integer,
  p_survivors integer,
  p_fainted_pokemon jsonb default '[]'::jsonb,
  p_details jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Accesso riservato al server' using errcode='42501';
  end if;
  if p_user_id is null then raise exception 'Utente non valido' using errcode='22023'; end if;
  perform set_config('request.jwt.claim.sub',p_user_id::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',p_user_id::text,'role','authenticated')::text,true);
  return public.renqd_pokemon_record_daily_red_attempt(
    p_opponent,p_result,p_turns,p_survivors,p_fainted_pokemon,p_details
  );
end;
$function$;

revoke all on function public.renqd_pokemon_record_daily_result(text,integer,boolean,jsonb) from public,anon,authenticated;
revoke all on function public.renqd_pokemon_record_daily_red_attempt(text,text,integer,integer,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.renqd_pokemon_record_daily_result_service(uuid,text,integer,boolean,jsonb) from public,anon,authenticated;
revoke all on function public.renqd_pokemon_record_daily_red_attempt_service(uuid,text,text,integer,integer,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.renqd_pokemon_record_daily_result_service(uuid,text,integer,boolean,jsonb) to service_role;
grant execute on function public.renqd_pokemon_record_daily_red_attempt_service(uuid,text,text,integer,integer,jsonb,jsonb) to service_role;
