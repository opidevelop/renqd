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
        year is distinct from (v_song->>'year')::integer
      )) then raise exception 'Song code % already belongs to a different season or franchise',v_song_code using errcode='23505'; end if;
      update public.drag_race_rumix_songs set title=v_song->>'title',
        version_label=coalesce(nullif(v_song->>'version_label',''),'Versione 1'),
        updated_by=v_actor,updated_at=now() where id=v_song_id;
      v_updated_songs := v_updated_songs + 1;
    else
      insert into public.drag_race_rumix_songs(song_code,title,version_label,franchise_id,season_id,year,audio_status,created_by,updated_by)
      values(v_song_code,v_song->>'title',coalesce(nullif(v_song->>'version_label',''),'Versione 1'),
        (v_song->>'franchise_id')::uuid,(v_song->>'season_id')::uuid,(v_song->>'year')::integer,'DISABLED',v_actor,v_actor)
      returning id into v_song_id;
      v_created_songs := v_created_songs + 1;
    end if;
  end loop;
  for v_verse in select value from jsonb_array_elements(coalesce(p_verses,'[]'::jsonb)) loop
    v_song_code := upper(trim(v_verse->>'song_code'));
    select id into v_song_id from public.drag_race_rumix_songs where song_code=v_song_code and deleted_at is null;
    if v_song_id is null then raise exception 'Unknown song code %',v_song_code using errcode='23503'; end if;
    v_queen_id := (v_verse->>'queen_id')::uuid;
    v_verse_id := nullif(v_verse->>'verse_id','')::uuid;
    if v_verse_id is not null then
      select id,deleted_at into v_existing_id,v_existing_deleted_at from public.drag_race_rumix_verses where id=v_verse_id for update;
      if found then
        if v_existing_deleted_at is not null then raise exception 'Verse % is in trash; restore it before importing',v_verse_id using errcode='23505'; end if;
        update public.drag_race_rumix_verses set song_id=v_song_id,queen_id=v_queen_id,
          start_seconds=(v_verse->>'start_seconds')::numeric,end_seconds=(v_verse->>'end_seconds')::numeric,
          lyrics=v_verse->>'lyrics',updated_by=v_actor,updated_at=now() where id=v_verse_id;
        v_updated_verses := v_updated_verses + 1;
      else
        insert into public.drag_race_rumix_verses(id,song_id,queen_id,start_seconds,end_seconds,lyrics,created_by,updated_by)
        values(v_verse_id,v_song_id,v_queen_id,(v_verse->>'start_seconds')::numeric,(v_verse->>'end_seconds')::numeric,v_verse->>'lyrics',v_actor,v_actor);
        v_created_verses := v_created_verses + 1;
      end if;
    else
      select id into v_existing_id from public.drag_race_rumix_verses
      where song_id=v_song_id and queen_id=v_queen_id and deleted_at is null for update;
      if found then
        update public.drag_race_rumix_verses set start_seconds=(v_verse->>'start_seconds')::numeric,
          end_seconds=(v_verse->>'end_seconds')::numeric,lyrics=v_verse->>'lyrics',
          updated_by=v_actor,updated_at=now() where id=v_existing_id;
        v_updated_verses := v_updated_verses + 1;
      else
        insert into public.drag_race_rumix_verses(song_id,queen_id,start_seconds,end_seconds,lyrics,created_by,updated_by)
        values(v_song_id,v_queen_id,(v_verse->>'start_seconds')::numeric,(v_verse->>'end_seconds')::numeric,v_verse->>'lyrics',v_actor,v_actor);
        v_created_verses := v_created_verses + 1;
      end if;
    end if;
  end loop;
  return jsonb_build_object('createdSongs',v_created_songs,'updatedSongs',v_updated_songs,'createdVerses',v_created_verses,'updatedVerses',v_updated_verses);
end;
$function$;
revoke all on function public.drag_race_rumix_apply_import(jsonb,jsonb) from public,anon;
grant execute on function public.drag_race_rumix_apply_import(jsonb,jsonb) to authenticated;
