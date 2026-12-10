with level_rewards as (
  select e.user_id,
    least(100,1+greatest(0,floor((-96+sqrt(9216+16*greatest(0,e.total_xp)))/8)::integer)) as level
  from public.pokemon_experience e
), unlocked as (
  select user_id,'title-allenatore-esordiente'::text as reward_key,'TITLE'::text as reward_kind from level_rewards where level>=5
  union all select user_id,'title-capopalestra','TITLE' from level_rewards where level>=10
  union all select user_id,'title-superquattro','TITLE' from level_rewards where level>=25
  union all select user_id,'title-campione','TITLE' from level_rewards where level>=50
  union all select user_id,'title-maestro-pokemon','TITLE' from level_rewards where level>=100
  union all select user_id,'cosmetic-pikachu-compagno','COSMETIC' from level_rewards where level>=10
  union all select user_id,'cosmetic-eevee-aura','COSMETIC' from level_rewards where level>=25
  union all select user_id,'cosmetic-charizard-aura','COSMETIC' from level_rewards where level>=50
  union all
  select user_id,'badge-prima-vittoria','BADGE'
  from public.pokemon_daily_game_results
  group by user_id
  having bool_or(coalesce(details->>'won','false')='true')
  union all
  select user_id,'badge-streak-7-giorni','BADGE'
  from public.pokemon_player_streaks where current_streak>=7
  union all
  select user_id,'badge-streak-30-giorni','BADGE'
  from public.pokemon_player_streaks where current_streak>=30
  union all
  select user_id,'badge-tripletta-giornaliera','BADGE'
  from public.pokemon_daily_completions
  group by user_id,challenge_date
  having count(distinct game_mode)>=3
)
insert into public.pokemon_user_rewards(user_id,reward_key,reward_kind)
select user_id,reward_key,reward_kind from unlocked
on conflict(user_id,reward_key) do nothing;
