create or replace function private.soundcheck_close_pending_invites()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status='LOBBY' and new.status<>'LOBBY' then
    update private.soundcheck_invites
    set status='CANCELLED', responded_at=now()
    where session_id=new.id and status='PENDING';
  end if;
  return new;
end;
$$;
revoke all on function private.soundcheck_close_pending_invites() from public, anon, authenticated;
drop trigger if exists soundcheck_close_pending_invites on private.soundcheck_sessions;
create trigger soundcheck_close_pending_invites
after update of status on private.soundcheck_sessions
for each row
when (old.status='LOBBY' and new.status<>'LOBBY')
execute function private.soundcheck_close_pending_invites();