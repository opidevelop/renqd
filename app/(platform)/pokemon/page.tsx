import { createClient } from "@/lib/supabase/server";
import { PokemonHub } from "@/components/pokemon/hub";
import type { PokemonDailyLeaderboardsProps } from "@/components/pokemon/daily-leaderboards";
import "../pokemon.css";

export const dynamic = "force-dynamic";

function romeDate() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return value.year + "-" + value.month + "-" + value.day;
}

export default async function PokemonHubPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data } = user ? await supabase.from("pokemon_daily_completions")
    .select("game_mode").eq("user_id", user.id).eq("challenge_date", romeDate())
    .in("game_mode", ["DOKU", "CONNECTIONS", "DAILY_RED"]) : { data: [] };
  const [{ data: experience }, { data: streak }, { data: rewards }] = await Promise.all([
    user ? supabase.from("pokemon_experience").select("total_xp").eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
    user ? supabase.from("pokemon_player_streaks").select("current_streak,longest_streak").eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
    user ? supabase.from("pokemon_user_rewards").select("reward_key,reward_kind").eq("user_id", user.id).order("unlocked_at", { ascending: true }) : Promise.resolve({ data: [] }),
  ]);
  const modes = ["DOKU", "CONNECTIONS", "DAILY_RED"] as const;
  const periods = ["daily", "weekly"] as const;
  const leaderboardEntries = await Promise.all(modes.flatMap((gameMode) => periods.map(async (period) => {
    if (!user) return { gameMode, period, rows: [] };
    const { data: rows } = await supabase.rpc("renqd_pokemon_daily_leaderboard_v2", { p_game_mode: gameMode, p_period: period });
    return { gameMode, period, rows: (rows ?? []) as PokemonDailyLeaderboardsProps["boards"]["DOKU"]["daily"] };
  })));
  const leaderboards = {
    DOKU: { daily: leaderboardEntries.find(x=>x.gameMode==="DOKU"&&x.period==="daily")?.rows??[], weekly: leaderboardEntries.find(x=>x.gameMode==="DOKU"&&x.period==="weekly")?.rows??[] },
    CONNECTIONS: { daily: leaderboardEntries.find(x=>x.gameMode==="CONNECTIONS"&&x.period==="daily")?.rows??[], weekly: leaderboardEntries.find(x=>x.gameMode==="CONNECTIONS"&&x.period==="weekly")?.rows??[] },
    DAILY_RED: { daily: leaderboardEntries.find(x=>x.gameMode==="DAILY_RED"&&x.period==="daily")?.rows??[], weekly: leaderboardEntries.find(x=>x.gameMode==="DAILY_RED"&&x.period==="weekly")?.rows??[] },
  };
  const completed = new Set((data ?? []).map((row) => row.game_mode));
  return <PokemonHub dokuCompleted={completed.has("DOKU")} connectionsCompleted={completed.has("CONNECTIONS")} dailyRedCompleted={completed.has("DAILY_RED")}
    totalXp={Number(experience?.total_xp ?? 0)} currentStreak={streak?.current_streak ?? 0} longestStreak={streak?.longest_streak ?? 0} rewards={rewards??[]} leaderboards={leaderboards} />;
}
