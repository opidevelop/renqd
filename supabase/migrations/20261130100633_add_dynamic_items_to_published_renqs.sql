create or replace function public.renqd_update_published_ranking_with_items(
  p_ranking_id uuid,
  p_title text,
  p_ordered_ids uuid[],
  p_tie_map jsonb,
  p_new_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_ranking public.rankings%rowtype;
  v_category text;
  v_item jsonb;
  v_new_item_id uuid;
  v_custom_item_id uuid;
  v_title text;
  v_subtitle text;
  v_image_url text;
  v_preview_url text;
  v_apple_music_url text;
  v_spotify_url text;
  v_provider text;
  v_external_id text;
  v_content_type text;
  v_payload jsonb;
  v_metadata jsonb;
  v_snapshot_items jsonb;
begin
  if v_user_id is null or not private.is_approved_user() then
    raise exception 'Account non autorizzato' using errcode='42501';
  end if;

  if jsonb_typeof(p_new_items) is distinct from 'array'
    or jsonb_array_length(p_new_items)<1
    or jsonb_array_length(p_new_items)>50
  then
    raise exception 'Nuovi elementi non validi' using errcode='22023';
  end if;

  select * into v_ranking
  from public.rankings
  where id=p_ranking_id and user_id=v_user_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Renq non trovato' using errcode='P0002';
  end if;
  if v_ranking.mode<>'RENQ' then
    raise exception 'È possibile aggiungere elementi solo a un Renq standard' using errcode='22023';
  end if;

  v_category:=case lower(coalesce(v_ranking.settings->>'category','custom'))
    when 'music' then 'MUSIC'
    when 'games' then 'VIDEOGAME'
    when 'film' then 'CINEMA'
    when 'books' then 'BOOK'
    when 'sport' then 'OTHER'
    when 'food' then 'OTHER'
    when 'travel' then 'OTHER'
    else 'CUSTOM'
  end;

  v_snapshot_items:=v_ranking.settings->'savedSnapshot'->'items';
  if jsonb_typeof(v_snapshot_items) is distinct from 'array' then
    raise exception 'Snapshot del Renq non valido' using errcode='22023';
  end if;

  for v_item in select value from jsonb_array_elements(p_new_items)
  loop
    v_new_item_id:=nullif(v_item->>'id','')::uuid;
    v_title:=trim(coalesce(v_item->>'title',''));
    v_subtitle:=nullif(trim(coalesce(v_item->>'subtitle','')),'');
    v_image_url:=nullif(trim(coalesce(v_item->>'imageUrl','')),'');
    v_preview_url:=nullif(trim(coalesce(v_item->>'previewUrl','')),'');
    v_apple_music_url:=nullif(trim(coalesce(v_item->>'appleMusicUrl','')),'');
    v_spotify_url:=nullif(trim(coalesce(v_item->>'spotifyUrl','')),'');
    v_provider:=nullif(trim(coalesce(v_item->>'provider','')),'');
    v_external_id:=nullif(trim(coalesce(v_item->>'externalId','')),'');
    v_content_type:=nullif(trim(coalesce(v_item->>'contentType',v_ranking.settings->>'contentType')),'');
    v_payload:=case when jsonb_typeof(v_item->'payload')='object' then v_item->'payload' else '{}'::jsonb end;

    if v_new_item_id is null or v_title='' or length(v_title)>120 or v_provider is null or v_external_id is null then
      raise exception 'Dati del nuovo elemento incompleti' using errcode='22023';
    end if;
    if (v_image_url is not null and v_image_url !~* '^https://')
      or (v_preview_url is not null and v_preview_url !~* '^https://')
      or (v_apple_music_url is not null and v_apple_music_url !~* '^https://')
      or (v_spotify_url is not null and v_spotify_url !~* '^https://')
    then
      raise exception 'URL del nuovo elemento non valido' using errcode='22023';
    end if;
    if exists(select 1 from public.ranking_items where id=v_new_item_id) then
      raise exception 'Identificativo elemento già utilizzato' using errcode='23505';
    end if;
    if exists(
      select 1
      from public.ranking_items ri
      join public.custom_items ci on ci.id=ri.custom_item_id
      where ri.ranking_id=p_ranking_id
        and ci.metadata->>'provider'=v_provider
        and ci.metadata->>'externalId'=v_external_id
    ) then
      raise exception 'Questo elemento è già presente nel Renq' using errcode='23505';
    end if;
    if v_category='MUSIC' and exists(
      select 1
      from public.ranking_items ri
      join public.custom_items ci on ci.id=ri.custom_item_id
      where ri.ranking_id=p_ranking_id
        and lower(ci.title)=lower(v_title)
        and lower(coalesce(ci.description,''))=lower(coalesce(v_subtitle,''))
    ) then
      raise exception 'Questo brano o album è già presente nel Renq' using errcode='23505';
    end if;

    v_metadata:=jsonb_build_object(
      'source','catalog',
      'provider',v_provider,
      'externalId',v_external_id,
      'previewUrl',v_preview_url,
      'appleMusicUrl',v_apple_music_url,
      'spotifyUrl',v_spotify_url,
      'contentType',v_content_type,
      'payload',v_payload
    );

    insert into public.custom_items(owner_id,category,title,description,image_url,is_reusable,metadata)
    values(v_user_id,v_category,v_title,v_subtitle,v_image_url,false,v_metadata)
    returning id into v_custom_item_id;

    insert into public.ranking_items(id,ranking_id,custom_item_id,title_snapshot,sort_order)
    values(
      v_new_item_id,
      p_ranking_id,
      v_custom_item_id,
      v_title,
      coalesce((select max(sort_order)+1 from public.ranking_items where ranking_id=p_ranking_id),0)
    );

    v_snapshot_items:=v_snapshot_items||jsonb_build_array(jsonb_build_object(
      'id',v_new_item_id::text,
      'title',v_title,
      'image_url',v_image_url,
      'description',v_subtitle,
      'rank_position',null,
      'tie_group_id',null,
      'score',null,
      'tie_order',0,
      'metadata',v_metadata
    ));
  end loop;

  update public.rankings
  set settings=jsonb_set(settings,'{savedSnapshot,items}',v_snapshot_items,true)
  where id=p_ranking_id and user_id=v_user_id;

  return public.renqd_update_published_ranking(p_ranking_id,p_title,p_ordered_ids,p_tie_map);
end;
$$;

revoke all on function public.renqd_update_published_ranking_with_items(uuid,text,uuid[],jsonb,jsonb) from public, anon;
grant execute on function public.renqd_update_published_ranking_with_items(uuid,text,uuid[],jsonb,jsonb) to authenticated;
