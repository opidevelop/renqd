-- A Queen has one verse entry per song version. Multiple lyrical sections are stored together;
-- start_seconds/end_seconds identify the first section used for the synchronized preview.
drop index if exists public.drag_race_rumix_verses_active_identity;
create unique index drag_race_rumix_verses_active_identity
  on public.drag_race_rumix_verses(song_id, queen_id)
  where deleted_at is null;
