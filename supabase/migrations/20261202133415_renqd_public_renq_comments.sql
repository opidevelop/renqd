begin;

-- Let approved users read comments on completed, publicly visible Renqs.
-- Name 'Em All keeps its dedicated visibility/block policies and RPC checks.
drop policy if exists ranking_comments_read_public_renq on public.ranking_comments;
create policy ranking_comments_read_public_renq
on public.ranking_comments
for select to authenticated
using (
  deleted_at is null
  and exists (
    select 1
    from public.rankings r
    join public.public_profiles owner_profile on owner_profile.user_id = r.user_id
    where r.id = ranking_comments.ranking_id
      and r.mode <> 'POKEMON_NAME_EM_ALL'
      and r.status = 'COMPLETED'
      and r.visibility = 'LIVE'
      and r.hidden_at is null
      and r.deleted_at is null
      and coalesce(r.settings ->> 'access', '') <> 'private'
      and owner_profile.is_private = false
      and not private.is_user_blocked_with(r.user_id)
      and not private.is_user_blocked_with(ranking_comments.author_id)
  )
);

-- Allow comments on those same public Renqs, without broadening the existing
-- owner/multiplayer permissions or Name 'Em All's stricter social rules.
drop policy if exists ranking_comments_insert_public_renq on public.ranking_comments;
create policy ranking_comments_insert_public_renq
on public.ranking_comments
for insert to authenticated
with check (
  author_id = (select auth.uid())
  and private.is_approved_user()
  and exists (
    select 1
    from public.rankings r
    join public.public_profiles owner_profile on owner_profile.user_id = r.user_id
    where r.id = ranking_comments.ranking_id
      and r.mode <> 'POKEMON_NAME_EM_ALL'
      and r.status = 'COMPLETED'
      and r.visibility = 'LIVE'
      and r.hidden_at is null
      and r.deleted_at is null
      and coalesce(r.settings ->> 'access', '') <> 'private'
      and owner_profile.is_private = false
      and not private.is_user_blocked_with(r.user_id)
  )
  and (
    parent_comment_id is null
    or exists (
      select 1
      from public.ranking_comments parent
      where parent.id = ranking_comments.parent_comment_id
        and parent.ranking_id = ranking_comments.ranking_id
        and parent.parent_comment_id is null
        and parent.deleted_at is null
        and not private.is_user_blocked_with(parent.author_id)
    )
  )
);

commit;
