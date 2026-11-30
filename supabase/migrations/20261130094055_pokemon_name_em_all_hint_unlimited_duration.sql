create or replace function public.renqd_pokemon_name_em_all_hint(
  p_session_id uuid,
  p_species_id integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.pokemon_name_em_all_sessions%rowtype;
  v_name text;
  v_length integer;
  v_hint_count integer;
  v_reveal integer;
begin
  if v_user_id is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode='42501';
  end if;

  select * into v_session
  from public.pokemon_name_em_all_sessions
  where id = p_session_id and owner_id = v_user_id
  for update;

  if not found
    or v_session.status <> 'ACTIVE'
    or (
      v_session.duration_seconds <> 0
      and (v_session.deadline_at is null or now() >= v_session.deadline_at)
    )
  then
    raise exception 'Partita non attiva' using errcode='P0002';
  end if;

  if not p_species_id = any(v_session.catalog_species_ids) then
    raise exception 'Pokémon non incluso nel catalogo' using errcode='22023';
  end if;

  if exists (
    select 1 from public.pokemon_name_em_all_discoveries
    where session_id = p_session_id
      and user_id = v_user_id
      and species_id = p_species_id
  ) then
    raise exception 'Pokémon già scoperto' using errcode='22023';
  end if;

  select name_it into v_name
  from public.pokemon_catalog_species
  where national_dex = p_species_id;

  if v_name is null then
    raise exception 'Pokémon non trovato' using errcode='P0002';
  end if;

  v_length := char_length(v_name);

  insert into public.pokemon_name_em_all_hints(session_id, user_id, species_id, hint_count)
  values (p_session_id, v_user_id, p_species_id, 1)
  on conflict (session_id, user_id, species_id) do update
    set hint_count = least(
      pokemon_name_em_all_hints.hint_count + 1,
      greatest(0, char_length(v_name) - 1)
    ),
    updated_at = now()
  returning hint_count into v_hint_count;

  v_reveal := least(v_hint_count, greatest(0, v_length - 1));

  return jsonb_build_object(
    'speciesId', p_species_id,
    'nameLength', v_length,
    'revealedPrefix', substring(v_name from 1 for v_reveal),
    'hintCount', v_hint_count,
    'assisted', v_hint_count > 0
  );
end;
$$;
