begin;
CREATE OR REPLACE FUNCTION private.soundcheck_store_artist_badges(p_session_id uuid, p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_session private.soundcheck_sessions%rowtype;
  v_part private.soundcheck_participants%rowtype;
  v_artist record;
  v_max_possible numeric;
  v_pct numeric;
  v_tier text;
begin
  select * into v_session from private.soundcheck_sessions where id=p_session_id;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=p_user_id;
  if not found or v_session.mode<>'TOP_FAN' then return; end if;
  for v_artist in
    select q.question->>'artistId' as artist_id,
           coalesce(q.question->>'artistName','Artista') as artist_name,
           count(*)::numeric as question_count,
           coalesce(sum((a->>'points')::numeric),0) as earned,
           coalesce(sum((1 + case when coalesce((q.question->>'timerSeconds')::integer,0)>0
             and coalesce((v_session.config->>'speedBonus')::boolean,true) then 0.5 else 0 end)
             * case when coalesce((v_session.config->>'comboMultipliers')::boolean,true) then 2 else 1 end),0) as max_possible
    from jsonb_array_elements(v_session.questions) with ordinality q(question,question_index)
    left join jsonb_array_elements(v_part.answers) a
      on (a->>'questionIndex')::integer=q.question_index-1
    where nullif(q.question->>'artistId','') is not null
    group by q.question->>'artistId',coalesce(q.question->>'artistName','Artista')
  loop
    v_pct := case when v_artist.question_count>0 and v_artist.max_possible>0
      then greatest(0,least(100,round(v_artist.earned/v_artist.max_possible*100,2)))
      else 0 end;
    v_tier := case
      when v_pct>=99 then 'TOP_0_01'
      when v_pct>=97 then 'TOP_0_1'
      when v_pct>=93 then 'TOP_1'
      when v_pct>=85 then 'TOP_5'
      when v_pct>=75 then 'TOP_10'
      when v_pct>=60 then 'TOP_25'
      when v_pct>=45 then 'TOP_50'
      else 'RISING' end;
    insert into private.soundcheck_artist_badges(user_id,artist_id,artist_name,tier,normalized_score,best_score,matches_played,updated_at)
    values(p_user_id,v_artist.artist_id,v_artist.artist_name,v_tier,v_pct,v_artist.earned,1,now())
    on conflict(user_id,artist_id) do update set
      artist_name=excluded.artist_name,
      tier=case when excluded.normalized_score>=private.soundcheck_artist_badges.normalized_score then excluded.tier else private.soundcheck_artist_badges.tier end,
      normalized_score=greatest(private.soundcheck_artist_badges.normalized_score,excluded.normalized_score),
      best_score=greatest(private.soundcheck_artist_badges.best_score,excluded.best_score),
      matches_played=private.soundcheck_artist_badges.matches_played+1,
      updated_at=now();
  end loop;
end;
$function$;
commit;
