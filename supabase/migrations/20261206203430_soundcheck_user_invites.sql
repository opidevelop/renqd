create table if not exists private.soundcheck_invites (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references private.soundcheck_sessions(id) on delete cascade,
  invited_user_id uuid not null references auth.users(id) on delete cascade,
  invited_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'PENDING' check (status in ('PENDING','ACCEPTED','DECLINED','CANCELLED')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (session_id, invited_user_id)
);
create index if not exists soundcheck_invites_inbox_idx
  on private.soundcheck_invites(invited_user_id, created_at desc) where status = 'PENDING';
alter table private.soundcheck_invites enable row level security;
alter table private.soundcheck_invites force row level security;
revoke all on table private.soundcheck_invites from public, anon, authenticated;

create or replace function public.renqd_soundcheck_search_users(p_query text)
returns table(user_id uuid, username text, display_name text, avatar_url text)
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_query text := lower(trim(coalesce(p_query,'')));
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  if length(v_query) < 2 or length(v_query) > 30 then return; end if;
  return query
    select pp.user_id, pp.username, coalesce(nullif(pp.display_name,''), pp.username), pp.avatar_url
    from public.public_profiles pp join public.profiles p on p.id=pp.user_id
    where p.status='APPROVED' and pp.user_id<>v_user and lower(pp.username) like v_query || '%'
    order by case when lower(pp.username)=v_query then 0 else 1 end, lower(pp.username) limit 8;
end;
$$;
revoke all on function public.renqd_soundcheck_search_users(text) from public, anon;
grant execute on function public.renqd_soundcheck_search_users(text) to authenticated;

create or replace function public.renqd_soundcheck_invite_user(p_session_id uuid,p_username text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid(); v_target uuid; v_session private.soundcheck_sessions%rowtype;
  v_count integer; v_pending integer; v_invite_id uuid; v_username text; v_display_name text;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select * into v_session from private.soundcheck_sessions where id=p_session_id for update;
  if not found or v_session.owner_id<>v_user or v_session.status<>'LOBBY' then
    raise exception 'Solo chi ha creato la lobby può invitare utenti mentre è in attesa' using errcode='42501';
  end if;
  select pp.user_id,pp.username,coalesce(nullif(pp.display_name,''),pp.username)
    into v_target,v_username,v_display_name
  from public.public_profiles pp join public.profiles p on p.id=pp.user_id
  where lower(pp.username)=lower(trim(coalesce(p_username,''))) and p.status='APPROVED';
  if v_target is null then raise exception 'Username non trovato o account non abilitato' using errcode='P0002'; end if;
  if v_target=v_user then raise exception 'Non puoi invitare te stesso' using errcode='22023'; end if;
  if exists(select 1 from private.soundcheck_participants where session_id=p_session_id and user_id=v_target and is_active) then
    raise exception 'Questo utente è già nella lobby' using errcode='23505';
  end if;
  select count(*) into v_count from private.soundcheck_participants where session_id=p_session_id and is_active;
  select count(*) into v_pending from private.soundcheck_invites where session_id=p_session_id and status='PENDING';
  if v_count+v_pending>=8 then raise exception 'Non ci sono più posti disponibili nella lobby' using errcode='22023'; end if;
  insert into private.soundcheck_invites(session_id,invited_user_id,invited_by)
  values(p_session_id,v_target,v_user)
  on conflict(session_id,invited_user_id) do update
    set invited_by=excluded.invited_by,status='PENDING',created_at=now(),responded_at=null
    where private.soundcheck_invites.status in ('DECLINED','CANCELLED')
  returning id into v_invite_id;
  if v_invite_id is null then
    select id into v_invite_id from private.soundcheck_invites
    where session_id=p_session_id and invited_user_id=v_target and status='PENDING';
  end if;
  if v_invite_id is null then raise exception 'Questo utente ha già partecipato a questa lobby' using errcode='23505'; end if;
  return jsonb_build_object('inviteId',v_invite_id,'username',v_username,'displayName',v_display_name,'status','PENDING');
end;
$$;
revoke all on function public.renqd_soundcheck_invite_user(uuid,text) from public, anon;
grant execute on function public.renqd_soundcheck_invite_user(uuid,text) to authenticated;

create or replace function public.renqd_soundcheck_list_my_invites()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid:=auth.uid(); v_result jsonb;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',i.id,'sessionId',i.session_id,'username',inviter.username,
    'displayName',coalesce(nullif(inviter.display_name,''),inviter.username),
    'mode',s.mode,'gameType',s.game_type,'createdAt',i.created_at,
    'participants',(select count(*) from private.soundcheck_participants p where p.session_id=s.id and p.is_active)
  ) order by i.created_at desc),'[]'::jsonb) into v_result
  from private.soundcheck_invites i
  join private.soundcheck_sessions s on s.id=i.session_id and s.status='LOBBY'
  join public.public_profiles inviter on inviter.user_id=i.invited_by
  where i.invited_user_id=v_user and i.status='PENDING';
  return v_result;
end;
$$;
revoke all on function public.renqd_soundcheck_list_my_invites() from public, anon;
grant execute on function public.renqd_soundcheck_list_my_invites() to authenticated;

create or replace function public.renqd_soundcheck_respond_invite(p_invite_id uuid,p_accept boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid:=auth.uid(); v_invite private.soundcheck_invites%rowtype;
  v_session private.soundcheck_sessions%rowtype; v_count integer;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select * into v_invite from private.soundcheck_invites
  where id=p_invite_id and invited_user_id=v_user for update;
  if not found or v_invite.status<>'PENDING' then raise exception 'Invito non più disponibile' using errcode='P0002'; end if;
  select * into v_session from private.soundcheck_sessions where id=v_invite.session_id for update;
  if not found or v_session.status<>'LOBBY' then
    update private.soundcheck_invites set status='CANCELLED',responded_at=now() where id=p_invite_id;
    raise exception 'La lobby non è più disponibile' using errcode='P0002';
  end if;
  if p_accept then
    select count(*) into v_count from private.soundcheck_participants where session_id=v_session.id and is_active;
    if v_count>=8 then raise exception 'La lobby è già al completo' using errcode='22023'; end if;
    insert into private.soundcheck_participants(session_id,user_id) values(v_session.id,v_user)
    on conflict(session_id,user_id) do update set is_active=true,status='ACTIVE',joined_at=now();
    update private.soundcheck_invites set status='ACCEPTED',responded_at=now() where id=p_invite_id;
  else
    update private.soundcheck_invites set status='DECLINED',responded_at=now() where id=p_invite_id;
  end if;
  return jsonb_build_object('accepted',p_accept,'sessionId',v_session.id);
end;
$$;
revoke all on function public.renqd_soundcheck_respond_invite(uuid,boolean) from public, anon;
grant execute on function public.renqd_soundcheck_respond_invite(uuid,boolean) to authenticated;
