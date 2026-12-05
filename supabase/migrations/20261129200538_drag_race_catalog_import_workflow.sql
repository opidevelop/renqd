-- Staff can stage imports and review duplicates; destructive operations are intentionally absent.
drop policy if exists drag_race_catalog_sync_runs_staff_insert on public.drag_race_catalog_sync_runs;
create policy drag_race_catalog_sync_runs_staff_insert on public.drag_race_catalog_sync_runs
 for insert to authenticated with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));
drop policy if exists drag_race_catalog_sync_runs_staff_update on public.drag_race_catalog_sync_runs;
create policy drag_race_catalog_sync_runs_staff_update on public.drag_race_catalog_sync_runs
 for update to authenticated using (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 )) with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));

drop policy if exists drag_race_catalog_import_rows_staff_insert on public.drag_race_catalog_import_rows;
create policy drag_race_catalog_import_rows_staff_insert on public.drag_race_catalog_import_rows
 for insert to authenticated with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));
drop policy if exists drag_race_catalog_import_rows_staff_update on public.drag_race_catalog_import_rows;
create policy drag_race_catalog_import_rows_staff_update on public.drag_race_catalog_import_rows
 for update to authenticated using (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 )) with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));

drop policy if exists drag_race_catalog_duplicate_reviews_staff_insert on public.drag_race_catalog_duplicate_reviews;
create policy drag_race_catalog_duplicate_reviews_staff_insert on public.drag_race_catalog_duplicate_reviews
 for insert to authenticated with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));
drop policy if exists drag_race_catalog_duplicate_reviews_staff_update on public.drag_race_catalog_duplicate_reviews;
create policy drag_race_catalog_duplicate_reviews_staff_update on public.drag_race_catalog_duplicate_reviews
 for update to authenticated using (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 )) with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));

drop policy if exists drag_race_catalog_change_log_staff_insert on public.drag_race_catalog_change_log;
create policy drag_race_catalog_change_log_staff_insert on public.drag_race_catalog_change_log
 for insert to authenticated with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));

drop policy if exists drag_race_catalog_workbooks_staff_insert on public.drag_race_catalog_workbooks;
create policy drag_race_catalog_workbooks_staff_insert on public.drag_race_catalog_workbooks
 for insert to authenticated with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));

drop policy if exists drag_race_catalog_franchises_staff_insert on public.drag_race_catalog_franchises;
create policy drag_race_catalog_franchises_staff_insert on public.drag_race_catalog_franchises
 for insert to authenticated with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));
drop policy if exists drag_race_catalog_franchises_owner_update on public.drag_race_catalog_franchises;
create policy drag_race_catalog_franchises_owner_update on public.drag_race_catalog_franchises
 for update to authenticated using (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role='OWNER'
 )) with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role='OWNER'
 ));

drop policy if exists drag_race_catalog_queens_staff_insert on public.drag_race_catalog_queens;
create policy drag_race_catalog_queens_staff_insert on public.drag_race_catalog_queens
 for insert to authenticated with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));
drop policy if exists drag_race_catalog_queens_owner_update on public.drag_race_catalog_queens;
create policy drag_race_catalog_queens_owner_update on public.drag_race_catalog_queens
 for update to authenticated using (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role='OWNER'
 )) with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role='OWNER'
 ));

drop policy if exists drag_race_catalog_seasons_staff_insert on public.drag_race_catalog_seasons;
create policy drag_race_catalog_seasons_staff_insert on public.drag_race_catalog_seasons
 for insert to authenticated with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));
drop policy if exists drag_race_catalog_seasons_owner_update on public.drag_race_catalog_seasons;
create policy drag_race_catalog_seasons_owner_update on public.drag_race_catalog_seasons
 for update to authenticated using (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role='OWNER'
 )) with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role='OWNER'
 ));

drop policy if exists drag_race_catalog_participations_staff_insert on public.drag_race_catalog_participations;
create policy drag_race_catalog_participations_staff_insert on public.drag_race_catalog_participations
 for insert to authenticated with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
 ));
drop policy if exists drag_race_catalog_participations_owner_update on public.drag_race_catalog_participations;
create policy drag_race_catalog_participations_owner_update on public.drag_race_catalog_participations
 for update to authenticated using (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role='OWNER'
 )) with check (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role='OWNER'
 ));

-- Use scalar subqueries for auth helpers so Postgres evaluates them once per statement.
drop policy if exists drag_race_catalog_franchises_approved_read on public.drag_race_catalog_franchises;
create policy drag_race_catalog_franchises_approved_read on public.drag_race_catalog_franchises
 for select to authenticated using ((select private.is_approved_user()));
drop policy if exists drag_race_catalog_queens_approved_read on public.drag_race_catalog_queens;
create policy drag_race_catalog_queens_approved_read on public.drag_race_catalog_queens
 for select to authenticated using ((select private.is_approved_user()));
drop policy if exists drag_race_catalog_seasons_approved_read on public.drag_race_catalog_seasons;
create policy drag_race_catalog_seasons_approved_read on public.drag_race_catalog_seasons
 for select to authenticated using ((select private.is_approved_user()));
drop policy if exists drag_race_catalog_participations_approved_read on public.drag_race_catalog_participations;
create policy drag_race_catalog_participations_approved_read on public.drag_race_catalog_participations
 for select to authenticated using ((select private.is_approved_user()));

comment on policy drag_race_catalog_sync_runs_staff_insert on public.drag_race_catalog_sync_runs is 'Only approved OWNER/ADMIN can create catalog import runs.';
comment on policy drag_race_catalog_franchises_owner_update on public.drag_race_catalog_franchises is 'Existing franchise corrections are OWNER-only; no delete policy is provided.';


drop policy if exists drag_race_catalog_sync_runs_staff_read on public.drag_race_catalog_sync_runs;
create policy drag_race_catalog_sync_runs_staff_read on public.drag_race_catalog_sync_runs for select to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.status='APPROVED' and p.role in ('OWNER','ADMIN')));
drop policy if exists drag_race_catalog_import_rows_staff_read on public.drag_race_catalog_import_rows;
create policy drag_race_catalog_import_rows_staff_read on public.drag_race_catalog_import_rows for select to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.status='APPROVED' and p.role in ('OWNER','ADMIN')));
drop policy if exists drag_race_catalog_duplicate_reviews_staff_read on public.drag_race_catalog_duplicate_reviews;
create policy drag_race_catalog_duplicate_reviews_staff_read on public.drag_race_catalog_duplicate_reviews for select to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.status='APPROVED' and p.role in ('OWNER','ADMIN')));
drop policy if exists drag_race_catalog_change_log_owner_read on public.drag_race_catalog_change_log;
create policy drag_race_catalog_change_log_owner_read on public.drag_race_catalog_change_log for select to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.status='APPROVED' and p.role='OWNER'));
drop policy if exists drag_race_catalog_workbooks_owner_read on public.drag_race_catalog_workbooks;
create policy drag_race_catalog_workbooks_owner_read on public.drag_race_catalog_workbooks for select to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.status='APPROVED' and p.role='OWNER'));

-- Retire write paths belonging to the superseded legacy catalog importer.
revoke execute on function public.import_drag_race_archive(uuid,text,text,jsonb,jsonb,jsonb,jsonb,boolean) from public, anon, authenticated, service_role;
revoke execute on function public.admin_add_drag_race_entry(uuid,text,text,text,text,integer,integer,integer,text) from public, anon, authenticated, service_role;
