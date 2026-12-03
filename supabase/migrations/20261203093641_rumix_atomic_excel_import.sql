create or replace function public.drag_race_rumix_apply_import(p_songs jsonb, p_verses jsonb)
returns jsonb language plpgsql security definer
set search_path = 'pg_catalog','public','private'
as $function$
declare
  v_actor uuid := auth.uid();
  v_song jsonb;
  v_verse jsonb;
  v_song_code text;
  v_song_id uuid;
  v_queen_id uuid;
  v_verse_id uuid;
  v_existing_id uuid;
  v_existing_deleted_at timestamptz;
  v_created_songs integer := 0;
  v_updated_songs integer := 0;
  v_created_verses integer := 0;
  v_updated_verses integer := 0;
begin
  if not exists (select 1 from public.profiles p where p.id=v_actor and p.status='APPROVED' and p.role='OWNER') then
    raise exception 'OWNER permission required' using errcode='42501';
  end if;
  if jsonb_typeof(coalesce(p_songs,'[]'::jsonb)) <> 'array' or jsonb_typeof(coalesce(p_verses,'[]'::jsonb)) <> 'array' then
    raise exception 'Invalid import payload' using errcode='22023';
  end if;
  for v_song in select value from jsonb_array_elements(coalesce(p_songs,'[]'::jsonb)) loop
    v_song_code := upper(trim(v_song->>'song_code'));
    select id into v_song_id from public.drag_race_rumix_songs where song_code=v_song_code and deleted_at is null for update;
    if found then
      if exists (select 1 from public.drag_race_rumix_songs where id=v_song_id and (
        franchise_id is distinct from (v_song->>'franchise_id')::uuid or
        season_id is distinct from (v_song->>'season_id')::uuid or
        year is distinct from (v_song-¶»§q«^