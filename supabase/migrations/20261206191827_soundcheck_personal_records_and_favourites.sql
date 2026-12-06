begin;
create table if not exists private.soundcheck_results (
  id uuid primary key default gen_random_uuid(), session_id uuid not null references private.soundcheck_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade, mode text not null, game_type text not null,
  score numeric(12,2) not null, correct_count integer not null, wrong_count integer not null, skipped_count integer not null,
  best_combo integer not null, normalized_score numeric(6,2), tier text, result_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), unique(session_id,user_id)
);
create table if not exists private.soundcheck_user_stats (
  user_id uuid not null references auth.users(id) on delete cascade, mode text not null check(mode in ('GUESS_THE_SONG','TOP_FAN')),
  matches_played integer not null default 0, total_score numeric(14,2) not null default 0, best_score numeric(12,2) not null default 0,
  correct_count integer not null default 0, wrong_count integer not null default 0, skipped_count integer not null default 0,
  best_combo integer not null default 0, updated_at timestamptz not null default now(), primary key(user_id,mode)
);
create table if not exists private.soundcheck_favourite_genres (
  user_id uuid not null references auth.users(id) on delete cascade, genre text not null,
  matches_selected integer not null default 0, updated_at timestamptz not null default now(), primary key(user_id,genre)
);
alter table private.soundcheck_results enable row level security;
alter table private.soundcheck_results force row level security;
alter table private.soundcheck_user_stats enable row level security;
alter table private.soundcheck_user_stats force row level security;
alter table private.soundcheck_favourite_genres enable row level security;
alter table private.soundcheck_favourite_genres force row level security;
revoke all on private.soundcheck_results,private.soundcheck_user_stats,private.soundcheck_favourite_genres from anon,authenticated;
create index if not exists soundcheck_results_user_idx on private.soundcheck_results(user_id,created_at desc);
create index if not exists soundcheck_user_stats_user_idx on private.soundcheck_user_stats(user_id,mode);

create or replace function private.soundcheck_record_result(p_session_id uuid,p_user_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_session private.soundcheck_sessions%rowtype; v_part private.soundcheck_participants%rowtype; v_max_per_question numeric; v_normalized numeric; v_tier text; v_genre text;
begin
  select * into v_session from private.soundcheck_sessions where id=p_session_id;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=p_user_id;
  if not found or v_session.id is null then return; end if;
  v_max_per_question := (1 + case when coalesce((v_session.config->>'speedBonus')::boolean,true) then 0.5 else 0 end)
    * case when coalesce((v_session.config->>'comboMultipliers')::boolean,true) then 2 else 1 end;
  v_normalized := case when jsonb_array_length(v_session.questions)>0 and v_max_per_question>0
    then greatest(0,least(100,round(v_part.score/(jsonb_array_length(v_session.questions)*v_max_per_question)*100,2))) else 0 end;
  v_tier := case when v_normalized>=99 then 'TOP 0.01%' when v_normalized>=97 then 'TOP 0.1%' when v_normalized>=93 then 'TOP 1%' when v_normalized>=85 then 'TOP 5%' when v_normalized>=75 then 'TOP 10%' when v_normalized>=60 then 'TOP 25%' when v_normalized>=45 then 'TOP 50%' else 'IN CRESCITA' end;
  insert into private.soundcheck_results(session_id,user_id,mode,game_type,score,correct_count,wrong_count,skipped_count,best_combo,normalized_score,tier,result_snapshot)
  values(p_session_id,p_user_id,v_session.mode,v_session.game_type,v_part.score,v_part.correct_count,v_part.wrong_count,v_part.skipped_count,v_part.best_combo,
    case when v_session.mode='TOP_FAN' then v_normalized else null end,case when v_session.mode='TOP_FAN' then v_tier else null end,
    jsonb_build_object('questionCount',jsonb_array_length(v_session.questions),'score',v_part.score,'correct',v_part.correct_count,'wrong',v_part.wrong_count,'skipped',v_part.skipped_count,'bestCombo',v_part.best_combo,'normalizedScore',v_normalized,'tier',v_tier))
  on conflict(session_id,user_id) do nothing;
  if not found then return; end if;
  insert into private.soundcheck_user_stats(user_id,mode,matches_played,total_score,best_score,correct_count,wrong_count,skipped_count,best_combo,updated_at)
  values(p_user_id,v_session.mode,1,v_part.score,v_part.score,v_part.correct_count,v_part.wrong_count,v_part.skipped_count,v_part.best_combo,now())
  on conflict(user_id,mode) do update set matches_played=private.soundcheck_user_stats.matches_played+1,
    total_score=private.soundcheck_user_stats.total_score+excluded.total_score,best_score=greatest(private.soundcheck_user_stats.best_score,excluded.best_score),
    correct_count=private.soundcheck_user_stats.correct_count+excluded.correct_count,wrong_count=private.soundcheck_user_stats.wrong_count+excluded.wrong_count,
    skipped_count=private.soundcheck_user_stats.skipped_count+excluded.skipped_count,best_combo=greatest(private.soundcheck_user_stats.best_combo,excluded.best_combo),updated_at=now();
  if jsonb_typeof(v_session.config->'genres')='array' then
    for v_genre in select distinct value from jsonb_array_elements_text(v_session.config->'genres') loop
      insert into private.soundcheck_favourite_genres(user_id,genre,matches_selected,updated_at) values(p_user_id,v_genre,1,now())
      on conflict(user_id,genre) do update set matches_selected=private.soundcheck_favourite_genres.matches_selected+1,updated_at=now();
    end loop;
  end if;
  perform private.soundcheck_store_artist_badges(p_session_id,p_user_id);
end;
$$;
revoke all on function private.soundcheck_record_result(uuid,uuid) from public,anon,authenticated;

create or replace function public.renqd_soundcheck_get_my_stats()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_modes jsonb; v_genres jsonb; v_results jsonb;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('mode',mode,'matchesPlayed',matches_played,'totalScore',total_score,'bestScore',best_score,'correct',correct_count,'wrong',wrong_count,'skipped',skipped_count,'bestCombo',best_combo) order by mode),'[]'::jsonb) into v_modes from private.soundcheck_user_stats where user_id=v_user;
  select coalesce(jsonb_agg(jsonb_build_object('genre',genre,'matchesSelected',matches_selected) order by matches_selected desc,genre),'[]'::jsonb) into v_genres from private.soundcheck_favourite_genres where user_id=v_user;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'mode',mode,'gameType',game_type,'score',score,'correct',correct_count,'wrong',wrong_count,'skipped',skipped_count,'bestCombo',best_combo,'normalizedScore',normalized_score,'tier',tier,'createdAt',created_at) order by created_at desc),'[]'::jsonb)
  into v_results from (select * from private.soundcheck_results where user_id=v_user order by created_at desc limit 20) r;
  return jsonb_build_object('modes',v_modes,'favouriteGenres',v_genres,'recentResults',v_results);
end;
$$;
revoke all on function public.renqd_soundcheck_get_my_stats() from public,anon;
grant execute on function public.renqd_soundcheck_get_my_stats() to authenticated;
create or replace function private.soundcheck_record_completed_participants(p_session_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_part record;
begin
  for v_part in select user_id from private.soundcheck_participants where session_id=p_session_id and is_active loop
    perform private.soundcheck_record_result(p_session_id,v_part.user_id);
  end loop;
end;
$$;
revoke all on function private.soundcheck_record_completed_participants(uuid) from public,anon,authenticated;
create or replace function public.renqd_soundcheck_get_profile_badges(p_username text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_target uuid; v_private boolean; v_result jsonb;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select pp.user_id,coalesce(pp.is_private,false) into v_target,v_private from public.public_profiles pp
  join public.profiles p on p.id=pp.user_id and p.status='APPROVED' where lower(pp.username)=lower(trim(p_username));
  if v_target is null or (v_private and v_target<>v_user) then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object('artistId',artist_id,'artistName',artist_name,'tier',tier,'score',normalized_score,'matchesPlayed',matches_played,'updatedAt',updated_at) order by normalized_score desc,artist_name),'[]'::jsonb)
  into v_result from private.soundcheck_artist_badges where user_id=v_target;
  return v_result;
end;
$$;
revoke all on function public.renqd_soundcheck_get_profile_badges(text) from public,anon;
grant execute on function public.renqd_soundcheck_get_profile_badges(text) to authenticated;
commit;