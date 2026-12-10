begin;

drop policy if exists site_visual_settings_owner_insert on public.site_visual_settings;
drop policy if exists site_visual_settings_owner_update on public.site_visual_settings;

create policy site_visual_settings_staff_insert
on public.site_visual_settings for insert to authenticated
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.status = 'APPROVED'
      and p.role in ('OWNER','ADMIN')
  )
);

create policy site_visual_settings_staff_update
on public.site_visual_settings for update to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.status = 'APPROVED'
      and p.role in ('OWNER','ADMIN')
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.status = 'APPROVED'
      and p.role in ('OWNER','ADMIN')
  )
);

drop policy if exists banner_artwork_owner_insert on storage.objects;
drop policy if exists banner_artwork_owner_update on storage.objects;
drop policy if exists banner_artwork_owner_delete on storage.objects;

create policy banner_artwork_staff_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'banner-artwork'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.status = 'APPROVED'
      and p.role in ('OWNER','ADMIN')
  )
);

create policy banner_artwork_staff_update
on storage.objects for update to authenticated
using (
  bucket_id = 'banner-artwork'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.status = 'APPROVED'
      and p.role in ('OWNER','ADMIN')
  )
)
with check (
  bucket_id = 'banner-artwork'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.status = 'APPROVED'
      and p.role in ('OWNER','ADMIN')
  )
);

create policy banner_artwork_staff_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'banner-artwork'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.status = 'APPROVED'
      and p.role in ('OWNER','ADMIN')
  )
);

commit;
