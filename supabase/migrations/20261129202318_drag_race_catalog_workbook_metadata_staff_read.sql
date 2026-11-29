drop policy if exists drag_race_catalog_workbooks_owner_read on public.drag_race_catalog_workbooks;
create policy drag_race_catalog_workbooks_staff_read on public.drag_race_catalog_workbooks
 for select to authenticated using (exists (
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.status='APPROVED' and p.role in ('OWNER','ADMIN')
));