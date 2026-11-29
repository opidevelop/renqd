drop function if exists public.import_drag_race_archive(uuid,text,text,jsonb,jsonb,jsonb,jsonb,boolean);
drop function if exists public.admin_add_drag_race_entry(uuid,text,text,text,text,integer,integer,integer,text);
drop table if exists public.drag_race_archive_imports;
drop table if exists public.drag_race_catalog_sync_state;