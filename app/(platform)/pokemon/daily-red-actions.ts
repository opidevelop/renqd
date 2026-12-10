"use server";

import { revalidatePath } from "next/cache";
import { createHmac, timingSafeEqual } from "node:crypto";
import { Battle } from "@pkmn/sim";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { chooseDailyRedAiMove, createDailyRedBattle, getDailyRedBattleView, getDailyRedTrainerById, getDailyRedTrainerOptions } from "@/lib/pokemon/daily-red-engine";

type BattleTokenPayload = {
  userId: string;
  date: string;
  trainerId: string;
  battle: unknown;
  attemptRecorded: boolean;
};
type PlayerChoice = { type: "move" | "switch"; index: number; terastallize?: boolean };

function secret() {
  const value = process.env.POKEMON_BATTLE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!value) throw new Error("Battle signing secret non configurato.");
  return value;
}
function sign(payload: BattleTokenPayload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret()).update(body).digest("base64url");
  return body + "." + signature;
}
function verify(token: string, userId: string, date: string): BattleTokenPayload {
  const [body,signature] = token.split(".");
  if (!body || !signature) throw new Error("Sessione di battaglia non valida.");
  const expected = createHmac("sha256",secret()).update(body).digest();
  const actual = Buffer.from(signature,"base64url");
  if (actual.length!==expected.length || !timingSafeEqual(actual,expected)) throw new Error("Firma della battaglia non valida.");
  const payload = JSON.parse(Buffer.from(body,"base64url").toString("utf8")) as BattleTokenPayload;
  if (payload.userId!==userId || payload.date!==date) throw new Error("Sessione non associata a questo account o a questa giornata.");
  return payload;
}
function romeDate() {
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  ...[truncated]