begin;
create schema if not exists private;

create table if not exists private.soundcheck_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('GUESS_THE_SONG','TOP_FAN')),
  game_type text not null check (game_type in ('SOLO','BATTLE_ROYALE','PARALLEL_PLAY')),
  status text not null default 'LOBBY' check (status in ('LOBBY','ACTIVE','COMPLETED','CANCELLED')),
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config)='object'),
  questions jsonb not null check (jsonb_typeof(questions)='array'),
  current_question integer not null default 0 check (current_question>=0),
  question_started_at timestamptz,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz
);
create table if not exists private.soundcheck_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references private.soundcheck_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  is_active boolean not null default true,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','COMPLETED','LEFT')),
  current_question integer not null default 0 check (current_question>=0),
  question_started_at timestamptz,
  score numeric(12,2) not null default 0,
  current_combo integer not null default 0,
  best_combo integer not null default 0,
  correct_count integer not null default 0,
  wrong_count integer not null default 0,
  skipped_count integer not null default 0,
  answers jsonb not null default '[]'::jsonb check (jsonb_typeof(answers)='array'),
  joined_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(session_id,user_id)
);
create table if not exists private.soundcheck_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  mode text not null check (mode in ('GUESS_THE_SONG','TOP_FAN')),
  config jsonb not null check (jsonb_typeof(config)='object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,name)
);
create table if not exists private.soundcheck_artist_badges (
  user_id uuid not null references auth.users(id) on delete cascade,
  artist_id text not null,
  artist_name text not null,
  tier text not null check (tier in ('TOP_0_01','TOP_0_1','TOP_1','TOP_5','TOP_10','TOP_25','TOP_50','RISING')),
  normalized_score numeric(6,2) not null default 0,
  best_score numeric(12,2) not null default 0,
  matches_played integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key(user_id,artist_id)
);
create index if not exists soundcheck_sessions_lobby_idx on private.soundcheck_sessions(status,created_at desc) where status='LOBBY';
create index if not exists soundcheck_participants_user_idx on private.soundcheck_participants(user_id,status,joined_at desc);
create index if not exists soundcheck_badges_user_idx on private.soundcheck_artist_badges(user_id,updated_at desc);
alter table private.soundcheck_sessions enable row level security;
alter table private.soundcheck_sessions force row level security;
alter table private.soundcheck_participants enable row level security;
alter table private.soundcheck_participants force row level security;
alter table private.soundcheck_challenges enable row level security;
alter table private.soundcheck_challenges force row level security;
alter table private.soundcheck_artist_badges enable row level security;
alter table private.soundcheck_artist_badges force row level security;
revoke all on private.soundcheck_sessions,private.soundcheck_participants,private.soundcheck_challenges,private.soundcheck_artist_badges from anon,authenticated;

create or replace function private.soundcheck_store_artist_badges(p_session_id uuid,p_user_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare
  v_session private.soundcheck_sessions%rowtype;
  v_part private.soundcheck_participants%rowtype;
  v_artist record;
  v_max_per_question numeric;
  v_pct numeric;
  v_tier text;
begin
  select * into v_session from private.soundcheck_sessions where id=p_session_id;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=p_user_id;
  if not found or v_session.mode<>'TOP_FAN' then return; end if;
  v_max_per_question := (1 + case when coalesce((v_session.config->>'speedBonus')::boolean,true) then 0.5 else 0 end)
    * case when coalesce((v_session.config->>'comboMultipliers')::boolean,true) then 2 else 1 end;
  for v_artist in
    select a->>'artistId' as artist_id,coalesce(a->>'artistName','Artista') as artist_name,
      count(*)::numeric as question_count,coalesce(sum((a->>'points')::numeric),0) as earned
    from jsonb_array_elements(v_part.answers) a
    where nullif(a->>'artistId','') is not null
    group by a->>'artistId',coalesce(a->>'artistName','Artista')
  loop
    v_pct := case when v_artist.question_count>0 and v_max_per_question>0
      then greatest(0,least(100,round(v_artist.earned/(v_artist.question_count*v_max_per_question)*100,2))) else 0 end;
    v_tier := case when v_pct>=99 then 'TOP_0_01' when v_pct>=97 then 'TOP_0_1' when v_pct>=93 then 'TOP_1'
      when v_pct>=85 then 'TOP_5' when v_pct>=75 then 'TOP_10' when v_pct>=60 then 'TOP_25'
      when v_pct>=45 then 'TOP_50' else 'RISING' end;
    insert into private.soundcheck_artist_badges(user_id,artist_id,artist_name,tier,normalized_score,best_score,matches_played,updated_at)
    values(p_user_id,v_artist.artist_id,v_artist.artist_name,v_tier,v_pct,v_part.score,1,now())
    on conflict(user_id,artist_id) do update set
      artist_name=excluded.artist_name,
      tier=case when excluded.normalized_score>=private.soundcheck_artist_badges.normalized_score then excluded.tier else private.soundcheck_artist_badges.tier end,
      normalized_score=greatest(private.soundcheck_artist_badges.normalized_score,excluded.normalized_score),
      best_score=greatest(private.soundcheck_artist_badges.best_score,excluded.best_score),
      matches_played=private.soundcheck_artist_badges.matches_played+1,updated_at=now();
  end loop;
end;
$$;
revoke all on function private.soundcheck_store_artist_badges(uuid,uuid) from public,anon,authenticated;

create or replace function public.renqd_soundcheck_create_session(p_mode text,p_game_type text,p_config jsonb,p_questions jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_id uuid; v_status text;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  if p_mode not in ('GUESS_THE_SONG','TOP_FAN') or p_game_type not in ('SOLO','BATTLE_ROYALE','PARALLEL_PLAY') then raise exception 'Configurazione non valida' using errcode='22023'; end if;
  if jsonb_typeof(p_config)<>'object' or jsonb_typeof(p_questions)<>'array' or jsonb_array_length(p_questions)<5 or jsonb_array_length(p_questions)>50 then raise exception 'La partita deve contenere da 5 a 50 domande' using errcode='22023'; end if;
  if exists(select 1 from jsonb_array_elements(p_questions) q where jsonb_typeof(q->'choices')<>'array' or jsonb_array_length(q->'choices')<>4 or nullif(q->>'correctChoiceId','') is null) then raise exception 'Una o più domande non sono valide' using errcode='22023'; end if;
  v_id:=gen_random_uuid(); v_status:=case when p_game_type='SOLO' then 'ACTIVE' else 'LOBBY' end;
  insert into private.soundcheck_sessions(id,owner_id,mode,game_type,status,config,questions,question_started_at,started_at)
  values(v_id,v_user,p_mode,p_game_type,v_status,p_config,p_questions,case when v_status='ACTIVE' then now() end,case when v_status='ACTIVE' then now() end);
  insert into private.soundcheck_participants(session_id,user_id,question_started_at) values(v_id,v_user,case when v_status='ACTIVE' then now() end);
  return jsonb_build_object('sessionId',v_id,'status',v_status);
end;
$$;

create or replace function public.renqd_soundcheck_join_session(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_session private.soundcheck_sessions%rowtype; v_count integer;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select * into v_session from private.soundcheck_sessions where id=p_session_id for update;
  if not found or v_session.status<>'LOBBY' then raise exception 'Lobby non disponibile' using errcode='P0002'; end if;
  if exists(select 1 from private.soundcheck_participants where session_id=p_session_id and user_id=v_user and is_active) then return jsonb_build_object('ok',true,'sessionId',p_session_id); end if;
  select count(*) into v_count from private.soundcheck_participants where session_id=p_session_id and is_active;
  if v_count>=8 then raise exception 'La lobby ha già raggiunto il limite di 8 giocatori' using errcode='22023'; end if;
  insert into private.soundcheck_participants(session_id,user_id) values(p_session_id,v_user);
  return jsonb_build_object('ok',true,'sessionId',p_session_id);
end;
$$;

create or replace function public.renqd_soundcheck_start_session(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_session private.soundcheck_sessions%rowtype; v_count integer;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select * into v_session from private.soundcheck_sessions where id=p_session_id for update;
  if not found or v_session.owner_id<>v_user or v_session.status<>'LOBBY' then raise exception 'Non puoi avviare questa lobby' using errcode='42501'; end if;
  select count(*) into v_count from private.soundcheck_participants where session_id=p_session_id and is_active;
  if v_count<2 then raise exception 'Servono almeno due giocatori per iniziare' using errcode='22023'; end if;
  update private.soundcheck_sessions set status='ACTIVE',started_at=now(),question_started_at=now() where id=p_session_id;
  update private.soundcheck_participants set question_started_at=now() where session_id=p_session_id and is_active;
  return jsonb_build_object('ok',true,'status','ACTIVE');
end;
$$;

create or replace function public.renqd_soundcheck_list_lobbies()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_result jsonb;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'mode',s.mode,'gameType',s.game_type,'createdAt',s.created_at,
    'questionCount',jsonb_array_length(s.questions),'participants',p.count,'owner',coalesce(pp.display_name,pp.username,'Giocatore'))
    order by s.created_at desc),'[]'::jsonb)
  into v_result from private.soundcheck_sessions s
  left join public.public_profiles pp on pp.user_id=s.owner_id
  left join lateral(select count(*)::integer as count from private.soundcheck_participants x where x.session_id=s.id and x.is_active) p on true
  where s.status='LOBBY' and s.game_type<>'SOLO' and s.created_at>now()-interval '2 hours'
    and not exists(select 1 from private.soundcheck_participants mine where mine.session_id=s.id and mine.user_id=v_user and mine.is_active);
  return v_result;
end;
$$;

create or replace function public.renqd_soundcheck_get_state(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_user uuid:=auth.uid(); v_session private.soundcheck_sessions%rowtype; v_part private.soundcheck_participants%rowtype;
  v_idx integer; v_question jsonb; v_timer integer; v_started timestamptz; v_seconds numeric; v_players jsonb;
  v_answered boolean; v_total integer; v_pct numeric; v_tier text;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select * into v_session from private.soundcheck_sessions where id=p_session_id;
  if not found then raise exception 'Partita non trovata' using errcode='P0002'; end if;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=v_user and is_active;
  if not found then raise exception 'Non fai parte della partita' using errcode='42501'; end if;
  v_total:=jsonb_array_length(v_session.questions);
  v_idx:=case when v_session.game_type='BATTLE_ROYALE' then v_session.current_question else v_part.current_question end;
  if v_session.status='ACTIVE' and v_idx<v_total then
    v_question:=v_session.questions->v_idx; v_timer:=coalesce((v_question->>'timerSeconds')::integer,0);
    v_started:=case when v_session.game_type='BATTLE_ROYALE' then v_session.question_started_at else v_part.question_started_at end;
    if v_timer>0 and v_started is not null and now()>=v_started+make_interval(secs=>v_timer) then
      if v_session.game_type='BATTLE_ROYALE' then
        update private.soundcheck_sessions set current_question=current_question+1,question_started_at=now() where id=p_session_id;
        v_idx:=v_idx+1;
        if v_idx>=v_total then
          update private.soundcheck_sessions set status='COMPLETED',completed_at=now() where id=p_session_id;
          update private.soundcheck_participants set status='COMPLETED',completed_at=coalesce(completed_at,now()) where session_id=p_session_id and is_active;
          for v_part in select * from private.soundcheck_participants where session_id=p_session_id and is_active loop perform private.soundcheck_store_artist_badges(p_session_id,v_part.user_id); end loop;
        end if;
      else
        update private.soundcheck_participants set current_question=current_question+1,question_started_at=now() where id=v_part.id;
        v_idx:=v_idx+1;
        if v_idx>=v_total then
          update private.soundcheck_participants set status='COMPLETED',completed_at=now() where id=v_part.id;
          perform private.soundcheck_store_artist_badges(p_session_id,v_user);
          if not exists(select 1 from private.soundcheck_participants where session_id=p_session_id and is_active and status<>'COMPLETED') then update private.soundcheck_sessions set status='COMPLETED',completed_at=now() where id=p_session_id; end if;
        end if;
      end if;
      select * into v_session from private.soundcheck_sessions where id=p_session_id;
      select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=v_user;
      v_idx:=case when v_session.game_type='BATTLE_ROYALE' then v_session.current_question else v_part.current_question end;
    end if;
  end if;
  v_answered:=exists(select 1 from jsonb_array_elements(v_part.answers) a where (a->>'questionIndex')::integer=v_idx);
  v_question:=case when v_session.status='ACTIVE' and v_idx<v_total then (v_session.questions->v_idx)-'correctChoiceId'-'sourceId'-'popularityRank' else null end;
  v_timer:=coalesce((v_question->>'timerSeconds')::integer,0);
  v_started:=case when v_session.game_type='BATTLE_ROYALE' then v_session.question_started_at else v_part.question_started_at end;
  v_seconds:=case when v_timer>0 and v_started is not null then greatest(0,v_timer-extract(epoch from (now()-v_started))) else 0 end;
  select coalesce(jsonb_agg(jsonb_build_object('userId',p.user_id,'displayName',coalesce(pp.display_name,pp.username,'Giocatore'),
    'username',pp.username,'score',p.score,'correct',p.correct_count,'wrong',p.wrong_count,'skipped',p.skipped_count,
    'combo',p.current_combo,'bestCombo',p.best_combo,'status',p.status,
    'currentQuestion',case when v_session.game_type='BATTLE_ROYALE' then v_session.current_question else p.current_question end)
    order by p.score desc,p.joined_at asc),'[]'::jsonb)
  into v_players from private.soundcheck_participants p left join public.public_profiles pp on pp.user_id=p.user_id
  where p.session_id=p_session_id and p.is_active;
  v_pct:=case when v_total>0 then greatest(0,least(100,round(v_part.score/(v_total*((1+case when coalesce((v_session.config->>'speedBonus')::boolean,true) then 0.5 else 0 end)*case when coalesce((v_session.config->>'comboMultipliers')::boolean,true) then 2 else 1 end))*100,2))) else 0 end;
  v_tier:=case when v_pct>=99 then 'TOP 0.01%' when v_pct>=97 then 'TOP 0.1%' when v_pct>=93 then 'TOP 1%' when v_pct>=85 then 'TOP 5%' when v_pct>=75 then 'TOP 10%' when v_pct>=60 then 'TOP 25%' when v_pct>=45 then 'TOP 50%' else 'IN CRESCITA' end;
  return jsonb_build_object('session',jsonb_build_object('id',v_session.id,'mode',v_session.mode,'gameType',v_session.game_type,
    'status',v_session.status,'currentQuestion',v_idx,'totalQuestions',v_total,'config',v_session.config),
    'participant',jsonb_build_object('userId',v_part.user_id,'score',v_part.score,'correct',v_part.correct_count,'wrong',v_part.wrong_count,
    'skipped',v_part.skipped_count,'combo',v_part.current_combo,'bestCombo',v_part.best_combo,'answered',v_answered,'status',v_part.status,'normalizedScore',v_pct,'tier',v_tier),
    'question',v_question,'secondsRemaining',round(v_seconds,1),'participants',v_players);
end;
$$;

create or replace function public.renqd_soundcheck_answer(p_session_id uuid,p_choice_id text,p_action text default 'ANSWER')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_user uuid:=auth.uid(); v_session private.soundcheck_sessions%rowtype; v_part private.soundcheck_participants%rowtype;
  v_idx integer; v_question jsonb; v_correct boolean; v_timer integer; v_started timestamptz; v_elapsed numeric;
  v_combo integer; v_multiplier numeric:=1; v_speed numeric:=0; v_points numeric:=0; v_reveal jsonb;
  v_answered_count integer; v_active_count integer; v_total integer; v_finished boolean:=false;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  if p_action not in ('ANSWER','SKIP') then raise exception 'Azione non valida' using errcode='22023'; end if;
  select * into v_session from private.soundcheck_sessions where id=p_session_id for update;
  if not found or v_session.status<>'ACTIVE' then raise exception 'Partita non attiva' using errcode='P0002'; end if;
  select * into v_part from private.soundcheck_participants where session_id=p_session_id and user_id=v_user and is_active for update;
  if not found or v_part.status<>'ACTIVE' then raise exception 'Partecipante non attivo' using errcode='42501'; end if;
  v_total:=jsonb_array_length(v_session.questions);
  v_idx:=case when v_session.game_type='BATTLE_ROYALE' then v_session.current_question else v_part.current_question end;
  if v_idx>=v_total then return jsonb_build_object('status','COMPLETED'); end if;
  if exists(select 1 from jsonb_array_elements(v_part.answers) a where (a->>'questionIndex')::integer=v_idx) then return jsonb_build_object('status','ALREADY_ANSWERED'); end if;
  v_question:=v_session.questions->v_idx; v_timer:=coalesce((v_question->>'timerSeconds')::integer,0);
  v_started:=case when v_session.game_type='BATTLE_ROYALE' then v_session.question_started_at else v_part.question_started_at end;
  v_elapsed:=case when v_started is null then 0 else extract(epoch from (now()-v_started)) end;
  if v_timer>0 and v_elapsed>=v_timer then
    if v_session.game_type='BATTLE_ROYALE' then
      update private.soundcheck_sessions set current_question=current_question+1,question_started_at=now() where id=p_session_id;
      if v_idx+1>=v_total then
        update private.soundcheck_sessions set status='COMPLETED',completed_at=now() where id=p_session_id;
        update private.soundcheck_participants set status='COMPLETED',completed_at=coalesce(completed_at,now()) where session_id=p_session_id and is_active;
        for v_part in select * from private.soundcheck_participants where session_id=p_session_id and is_active loop perform private.soundcheck_store_artist_badges(p_session_id,v_part.user_id); end loop;
      end if;
    else
      update private.soundcheck_participants set current_question=current_question+1,question_started_at=now() where id=v_part.id;
      if v_idx+1>=v_total then update private.soundcheck_participants set status='COMPLETED',completed_at=now() where id=v_part.id; perform private.soundcheck_store_artist_badges(p_session_id,v_user); end if;
    end if;
    return jsonb_build_object('status','TIME_EXPIRED');
  end if;
  if p_action='ANSWER' and not exists(select 1 from jsonb_array_elements(v_question->'choices') c where c->>'id'=p_choice_id) then raise exception 'Risposta non valida' using errcode='22023'; end if;
  v_correct:=p_action='ANSWER' and p_choice_id=v_question->>'correctChoiceId';
  if v_correct then
    v_combo:=v_part.current_combo+1;
    if coalesce((v_session.config->>'speedBonus')::boolean,true) and v_timer>0 then v_speed:=0.5*greatest(0,least(1,(v_timer-v_elapsed)/v_timer)); end if;
    if coalesce((v_session.config->>'comboMultipliers')::boolean,true) then v_multiplier:=case when v_combo>=10 then 2 when v_combo>=7 then 1.75 when v_combo>=5 then 1.5 when v_combo>=3 then 1.25 else 1 end; end if;
    v_points:=round((1+v_speed)*v_multiplier,2);
  else
    v_combo:=0;
    if p_action='SKIP' and coalesce((v_session.config->>'skipPenalty')::boolean,true) then v_points:=-0.5;
    elsif p_action='ANSWER' and coalesce((v_session.config->>'wrongPenalty')::boolean,true) then v_points:=-0.25; end if;
  end if;
  v_reveal:=v_question-'correctChoiceId'-'sourceId'-'popularityRank';
  update private.soundcheck_participants set score=score+v_points,current_combo=v_combo,best_combo=greatest(best_combo,v_combo),
    correct_count=correct_count+case when v_correct then 1 else 0 end,
    wrong_count=wrong_count+case when p_action='ANSWER' and not v_correct then 1 else 0 end,
    skipped_count=skipped_count+case when p_action='SKIP' then 1 else 0 end,
    answers=answers||jsonb_build_array(jsonb_build_object('questionIndex',v_idx,'correct',v_correct,'points',v_points,
      'artistId',v_question->>'artistId','artistName',v_question->>'artistName','choiceId',p_choice_id,'action',p_action))
  where id=v_part.id returning * into v_part;
  if v_session.game_type='BATTLE_ROYALE' then
    if v_correct then update private.soundcheck_sessions set current_question=current_question+1,question_started_at=now() where id=p_session_id;
    else
      select count(*) into v_active_count from private.soundcheck_participants where session_id=p_session_id and is_active and status='ACTIVE';
      select count(*) into v_answered_count from private.soundcheck_participants p where p.session_id=p_session_id and p.is_active and p.status='ACTIVE'
        and exists(select 1 from jsonb_array_elements(p.answers) a where (a->>'questionIndex')::integer=v_idx);
      if v_answered_count>=v_active_count then update private.soundcheck_sessions set current_question=current_question+1,question_started_at=now() where id=p_session_id; end if;
    end if;
    if v_idx+1>=v_total and (v_correct or v_answered_count>=v_active_count) then
      update private.soundcheck_sessions set status='COMPLETED',completed_at=now() where id=p_session_id;
      update private.soundcheck_participants set status='COMPLETED',completed_at=coalesce(completed_at,now()) where session_id=p_session_id and is_active;
      for v_part in select * from private.soundcheck_participants where session_id=p_session_id and is_active loop perform private.soundcheck_store_artist_badges(p_session_id,v_part.user_id); end loop;
      v_finished:=true;
    end if;
  else
    update private.soundcheck_participants set current_question=current_question+1,question_started_at=now() where id=v_part.id;
    if v_idx+1>=v_total then
      update private.soundcheck_participants set status='COMPLETED',completed_at=now() where id=v_part.id;
      perform private.soundcheck_store_artist_badges(p_session_id,v_user); v_finished:=true;
      if not exists(select 1 from private.soundcheck_participants where session_id=p_session_id and is_active and status='ACTIVE') then update private.soundcheck_sessions set status='COMPLETED',completed_at=now() where id=p_session_id; end if;
    end if;
  end if;
  return jsonb_build_object('status',case when v_correct then 'CORRECT' else case when p_action='SKIP' then 'SKIPPED' else 'WRONG' end end,
    'correct',v_correct,'points',v_points,'score',v_part.score,'combo',v_part.current_combo,'bestCombo',v_part.best_combo,
    'correctChoiceId',v_question->>'correctChoiceId','reveal',v_reveal,'finished',v_finished,'questionIndex',v_idx);
end;
$$;

create or replace function public.renqd_soundcheck_cancel_session(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_session private.soundcheck_sessions%rowtype;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select * into v_session from private.soundcheck_sessions where id=p_session_id for update;
  if not found or v_session.owner_id<>v_user then raise exception 'Solo chi ha creato la sfida può annullarla' using errcode='42501'; end if;
  if v_session.status in ('COMPLETED','CANCELLED') then return jsonb_build_object('ok',true,'status',v_session.status); end if;
  update private.soundcheck_sessions set status='CANCELLED',cancelled_at=now() where id=p_session_id;
  update private.soundcheck_participants set status='LEFT',is_active=false where session_id=p_session_id;
  return jsonb_build_object('ok',true,'status','CANCELLED');
end;
$$;

create or replace function public.renqd_soundcheck_leave_session(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_session private.soundcheck_sessions%rowtype;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select * into v_session from private.soundcheck_sessions where id=p_session_id for update;
  if not found then raise exception 'Partita non trovata' using errcode='P0002'; end if;
  if v_session.game_type='SOLO' or v_session.owner_id=v_user then
    update private.soundcheck_sessions set status='CANCELLED',cancelled_at=now() where id=p_session_id and status in ('LOBBY','ACTIVE');
    update private.soundcheck_participants set status='LEFT',is_active=false where session_id=p_session_id;
  else
    update private.soundcheck_participants set status='LEFT',is_active=false where session_id=p_session_id and user_id=v_user;
  end if;
  return jsonb_build_object('ok',true);
end;
$$;

create or replace function public.renqd_soundcheck_save_challenge(p_name text,p_mode text,p_config jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_id uuid;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  if char_length(trim(coalesce(p_name,''))) not between 2 and 60 or p_mode not in ('GUESS_THE_SONG','TOP_FAN') or jsonb_typeof(p_config)<>'object' then raise exception 'Sfida personalizzata non valida' using errcode='22023'; end if;
  insert into private.soundcheck_challenges(user_id,name,mode,config) values(v_user,trim(p_name),p_mode,p_config)
  on conflict(user_id,name) do update set mode=excluded.mode,config=excluded.config,updated_at=now() returning id into v_id;
  return jsonb_build_object('ok',true,'id',v_id);
end;
$$;

create or replace function public.renqd_soundcheck_list_challenges()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_result jsonb;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'mode',mode,'config',config,'updatedAt',updated_at) order by updated_at desc),'[]'::jsonb)
  into v_result from private.soundcheck_challenges where user_id=v_user;
  return v_result;
end;
$$;

create or replace function public.renqd_soundcheck_get_my_badges()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_result jsonb;
begin
  if v_user is null or not private.is_approved_user() then raise exception 'Account non autorizzato' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('artistId',artist_id,'artistName',artist_name,'tier',tier,'score',normalized_score,'matchesPlayed',matches_played,'updatedAt',updated_at) order by normalized_score desc,artist_name),'[]'::jsonb)
  into v_result from private.soundcheck_artist_badges where user_id=v_user;
  return v_result;
end;
$$;

do $$
declare fn record;
begin
  for fn in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname like 'renqd_soundcheck_%'
  loop
    execute format('revoke all on function %s from public,anon',fn.signature);
    execute format('grant execute on function %s to authenticated',fn.signature);
  end loop;
end $$;
commit;
