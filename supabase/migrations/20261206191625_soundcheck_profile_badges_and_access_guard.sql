begin;
create or replace function public.renqd_soundcheck_cancel_session(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_session private.soundcheck_sessions%rowtype;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select * into v_session from private.soundcheck_sessions where id=p_session_id for update;
  if not found or v_session.owner_id<>v_user then raise exception 'Solo chi ha creato la sfida può annullarla' using errcode='42501'; end if;
  if v_session.status in ('COMPLETED','CANCELLED') then return jsonb_build_object('ok',true,'status',v_session.status); end if;
  update private.soundcheck_sessions set status='CANCELLED',cancelled_at=now() where id=p_session_id;
  update private.soundcheck_participants set status='LEFT',is_active=false where session_id=p_session_id;
  return jsonb_build_object('ok',true,'status','CANCELLED');
end;
$$;
create or replace function public.renqd_soundcheck_get_profile_badges(p_username text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_target uuid; v_private boolean; v_result jsonb;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select pp.user_id,coalesce(pp.is_private,false) into v_target,v_private
  from public.public_profiles pp join public.profiles p on p.id=pp.user_id and p.status='APPROVED'
  where lower(pp.username)=lower(trim(p_username));
  if v_target is null or (v_private and v_target<>v_user) then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object('artistId',artist_id,'artistName',artist_name,'tier',tier,'score',normalized_score,'matchesPlayed',matches_played,'updatedAt',updated_at) order by normalized_score desc,artist_name),'[]'::jsonb)
  into v_result from private.soundcheck_artist_badges where user_id=v_target;
  return v_result;
end;
$$;
revoke all on function public.renqd_soundcheck_get_profile_badges(text) from public,anon;
grant execute on function public.renqd_soundcheck_get_profile_badges(text) to authenticated;
commit;