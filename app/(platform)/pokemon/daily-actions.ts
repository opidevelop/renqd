"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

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
  if(!completed)return {ok:false,error:"Il risultato giornaliero deve essere concluso."};
  if(!Number.isFinite(score)||score<0||score>100)return {ok:false,error:"Punteggio non valido."};
  if(gameMode==="DOKU"){
    const won=Number(details.correct)===9;
    if(won&&(score<80||score>100))return {ok:false,error:"Punteggio Pokédoku non valido."};
    if(!won&&score!==0)return {ok:false,error:"Una griglia incompleta non assegna EXP."};
  }
  if(gameMode==="CONNECTIONS"){
    const mistakes=Math.max(0,Number(details.mistakes??0));
    const groups=Math.max(0,Number(details.groups??0));
    if(mistakes>8||groups>4)return {ok:false,error:"Risultato Connections non valido."};
    const won=groups===4&&details.won===true;
    if(won&&score!==Math.max(80,100-Math.max(0,mistakes-4)*5))return {ok:false,error:"Punteggio Connections non coerente."};
    if(!won&&score!==0)return {ok:false,error:"Un puzzle incompleto non assegna EXP."};
  }
  const service=createServiceRoleClient();
  const { data, error } = await service.rpc("renqd_pokemon_record_daily_result_service", {
    p_user_id:user.id,p_game_mode: gameMode, p_score: score, p_completed: completed, p_details: details,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/pokemon");
  revalidatePath("/profile");
  revalidatePath("/profile/pokemon");
  revalidatePath("/rankings");
  return { ok: true, data };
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
