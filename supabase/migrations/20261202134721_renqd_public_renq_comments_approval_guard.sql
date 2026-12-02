begin;

drop policy if exists ranking_comments_read_public_renq on public.ranking_comments;
create policy ranking_comments_read_public_renq
on public.ranking_comments
for select to authenticated
using (
  private.is_approved_user()
  and deleted_at is null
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

commit;
