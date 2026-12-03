-- Rumix songs, versions, verses, private R2 references and archive snapshots.
create table if not exists public.drag_race_rumix_songs (
  id uuid primary key default gen_random_uuid(),
  song_code text not null unique,
  title text not null,
  version_label text not null default 'Versione 1',
  franchise_id uuid not null references public.drag_race_catalog_franchises(id) on delete restrict,
  season_id uuid not null references public.drag_race_catalog_seasons(id) on delete restrict,
  year integer not null check (year between 1900 and 2100),
  audio_object_key text,
  audio_filename text,
  audio_status text not null default 'DISABLED' check (audio_status in ('DISABLED','PENDING','AVAILABLE')),
  audio_authorized_at timestamptz,
  audio_authorized_by uuid references public.profiles(id) on delete set null,
  duration_seconds numeric(10,3),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint drag_race_rumix_song_code_format check (song_code ~ '^[A-Z0-9][A-Z0-9_-]{0,39}$'),
  constraint drag_race_rumix_song_audio_state check (
    (audio_status = 'AVAILABLE' and audio_object_key is not null and audio_authorized_at is not null)
    or audio_status <> 'AVAILABLE'
  )
);

create table if not ex¶»§q«^