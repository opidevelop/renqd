"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function getClient() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function getPokemonDailyProgressAction(gameMode: "DOKU" | "CONNECTIONS" | "DAILY_RED", challengeDate: string) {
  const { supabase, user } = await getClient();
  if (!user) return { ok: false, error: "Devi accedere a Renqd." };
  const { data, error } = await supabase.rpc("renqd_pokemon_get_daily_progress", {
    p_game_mode: gameMode, p_challenge_date: challengeDate,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, state: data && typeof data === "object" ? data : {} };
}

export async function savePokemonDailyProgressAction(gameMode: "DOKU" | "CONNECTIONS" | "DAILY_RED", challengeDate: string, state: Record<string, unknown>) {
  const { supabase, user } = await getClient();
  if (!user) return { ok: false, error: "Devi accedere a Renqd." };
  const { data, error } = await supabase.rpc("renqd_pokemon_save_daily_progress", {
    p_game_mode: gameMode, p_challenge_date: challengeDate, p_state: state,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/pokemon");
  return { ok: true, data };
}

export async function recordPokemonDailyResultAction(
  gameMode: "DOKU" | "CONNECTIONS",
  score: number,
  completed: boolean,
  details: Record<string, unknown>,
) {
  const { supabase, user } = await getClient();
  if (!user) return { ok: false, error: "Devi accedere a Renqd." };
  const { data, error } = await supabase.rpc("renqd_pokemon_record_daily_result", {
    p_game_mode: gameMode, p_score: score, p_completed: completed, p_details: details,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/pokemon");
  revalidatePath("/profile");
  revalidatePath("/profile/pokemon");
  revalidatePath("/rankings");
  return { ok: true, data };
}

export async function recordPokemonDailyRedAttemptAction(
  opponent: string,
  result: "win" | "loss",
  turns: number,
  survivors: number,
  faintedPokemon: string[],
  details: Record<string, unknown>,
) {
  const { supabase, user } = await getClient();
  if (!user) return { ok: false, error: "Devi accedere a Renqd." };
  const { data, error } = await supabase.rpc("renqd_pokemon_record_daily_red_attempt", {
    p_opponent: opponent, p_result: result, p_turns: turns, p_survivors: survivors,
    p_fainted_pokemon: faintedPokemon, p_details: details,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/pokemon");
  revalidatePath("/profile");
  revalidatePath("/profile/pokemon");
  revalidatePath("/rankings");
  return { ok: true, data: data as Record<string, unknown> };
}

export async function getPokemonDailyRedAttemptCountAction(challengeDate: string) {
  const { supabase, user } = await getClient();
  if (!user) return { ok: false, error: "Devi accedere a Renqd.", count: 0 };
  const { count, error } = await supabase.from("pokemon_daily_red_attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id).eq("challenge_date", challengeDate);
  if (error) return { ok: false, error: error.message, count: 0 };
  return { ok: true, count: count ?? 0 };
}
