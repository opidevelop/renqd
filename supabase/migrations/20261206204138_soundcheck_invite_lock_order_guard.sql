create or replace function public.renqd_soundcheck_respond_invite(p_invite_id uuid,p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid:=auth.uid();
  v_session_id uuid;
  v_invite private.soundcheck_invites%rowtype;
  v_session private.soundcheck_sessions%rowtype;
  v_count integer;
begin
  if v_user is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode='42501';
  end if;

  -- Lock the session before the invite row, matching the lobby-close trigger order.
  select i.session_id into v_session_id
  from private.soundcheck_invites i
  where i.id=p_invite_id and i.invited_user_id=v_user;
  if v_session_id is null then raise exception 'Invito non più disponibile' using errcode='P0002'; end if;

  select * into v_session
  from private.soundcheck_sessions
  where id=v_session_id
  for update;
  if not found or v_session.status<>'LOBBY' then
    raise exception 'La lobby non è più disponibile' using errcode='P0002';
  end if;

  select * into v_invite
  from private.soundcheck_invites
  where id=p_invite_id and invited_user_id=v_user
  for update;
  if not found or v_invite.status<>'PENDING' then
    raise exception 'Invito non più disponibile' using errcode='P0002';
  end if;

  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id=v_user and b.blocked_id=v_invite.invited_by)
       or (b.blocker_id=v_invite.invited_by and b.blocked_id=v_user)
  ) then
    raise exception 'Non puoi partecipare a questa lobby' using errcode='42501';
  end if;

  if p_accept then
    select count(*) into v_count
    from private.soundcheck_participants
    where session_id=v_session.id and is_active;
    if v_count>=8 then raise exception 'La lobby è già al completo' using errcode='22023'; end if;

    insert into private.soundcheck_participants(session_id,user_id)
    values(v_session.id,v_user)
    on conflict(session_id,user_id)
    do update set is_active=true,status='ACTIVE',joined_at=now();

    update private.soundcheck_invites
    set status='ACCEPTED',responded_at=now()
    where id=p_invite_id;
  else
    update private.soundcheck_invites
    set status='DECLINED',responded_at=now()
    where id=p_invite_id;
  end if;

  return jsonb_build_object('accepted',p_accept,'sessionId',v_session.id);
end;
$$;
revoke all on function public.renqd_soundcheck_respond_invite(uuid,boolean) from public, anon;
grant execute on function public.renqd_soundcheck_respond_invite(uuid,boolean) to authenticated;