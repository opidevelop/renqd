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
  const value=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return value.year+"-"+value.month+"-"+value.day;
}
async function context() {
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) throw new Error("Devi accedere a Renqd.");
  return {supabase,user};
}
async function getAttemptCount(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, date: string) {
  const {count,error}=await supabase.from("pokemon_daily_red_attempts").select("id",{count:"exact",head:true}).eq("user_id",userId).eq("challenge_date",date);
  if(error) throw new Error(error.message);
  return count??0;
}
async function saveToken(supabase: Awaited<ReturnType<typeof createClient>>, date: string, token: string, attemptRecorded: boolean) {
  const {error}=await supabase.rpc("renqd_pokemon_save_daily_progress",{
    p_game_mode:"DAILY_RED",p_challenge_date:date,p_state:{battleToken:token,attemptRecorded}
  });
  if(error) throw new Error(error.message);
}
function trimBattleLog(battle: Battle) {
  if(battle.log.length>80)battle.log.splice(0,battle.log.length-80);
}
function restoreBattle(payload: BattleTokenPayload) {
  const battle=Battle.fromJSON(payload.battle as never);
  const trainer=getDailyRedTrainerById(payload.trainerId);
  if(!trainer) throw new Error("Allenatore della sessione non valido.");
  return {battle,trainer};
}

export async function startDailyRedBattleAction(date: string, forceNew = false, trainerId?: string) {
  try {
    const {supabase,user}=await context();
    if(date!==romeDate()) throw new Error("La sfida Daily Red è disponibile solo per la giornata corrente.");
    const attempts=await getAttemptCount(supabase,user.id,date);
    const {data:saved,error:savedError}=await supabase.rpc("renqd_pokemon_get_daily_progress",{
      p_game_mode:"DAILY_RED",p_challenge_date:date
    });
    if(savedError) throw new Error(savedError.message);
    const savedState=saved&&typeof saved==="object"?saved as Record<string,unknown>:{};
    const existingToken=typeof savedState.battleToken==="string"?savedState.battleToken:"";
    if(existingToken){
      const payload=verify(existingToken,user.id,date);
      const restored=restoreBattle(payload);
      if(!forceNew||!restored.battle.ended){
        let result:Record<string,unknown>|null=null;
        if(payload.attemptRecorded&&restored.battle.ended){
          const {data:resultRow}=await supabase.from("pokemon_daily_game_results").select("awarded_xp,details").eq("user_id",user.id).eq("game_mode","DAILY_RED").eq("challenge_date",date).maybeSingle();
          if(resultRow)result={is_official:true,awarded_xp:resultRow.awarded_xp,details:resultRow.details};
        }
        return {ok:true,token:existingToken,view:getDailyRedBattleView(restored.battle,restored.trainer),attemptCount:attempts,attemptRecorded:payload.attemptRecorded,result};
      }
    }
    if(attempts>=3) return {ok:false,error:"Hai già utilizzato tutti e tre i tentativi.",attemptCount:attempts};
    if(!trainerId) return {ok:true,chooseTrainer:true,opponents:getDailyRedTrainerOptions(),attemptCount:attempts};
    const selectedTrainer=getDailyRedTrainerById(trainerId);
    if(!selectedTrainer) throw new Error("Seleziona un allenatore valido.");
    const {battle,trainer}=createDailyRedBattle(date,selectedTrainer.id);
    trimBattleLog(battle);
    const payload:BattleTokenPayload={userId:user.id,date,trainerId:trainer.id,battle:battle.toJSON(),attemptRecorded:false};
    const token=sign(payload);
    await saveToken(supabase,date,token,false);
    return {ok:true,token,view:getDailyRedBattleView(battle,trainer),attemptCount:attempts,attemptRecorded:false};
  } catch(error) {
    return {ok:false,error:error instanceof Error?error.message:"Impossibile avviare la battaglia.",attemptCount:0};
  }
}

export async function playDailyRedTurnAction(token: string, date: string, choice: PlayerChoice) {
  try {
    const {supabase,user}=await context();
    if(date!==romeDate())throw new Error("La sessione di battaglia è scaduta.");
    const {data:currentState,error:stateError}=await supabase.rpc("renqd_pokemon_get_daily_progress",{p_game_mode:"DAILY_RED",p_challenge_date:date});
    if(stateError)throw new Error(stateError.message);
    const currentToken=currentState&&typeof currentState==="object"?(currentState as Record<string,unknown>).battleToken:null;
    if(currentToken!==token)throw new Error("La battaglia è già stata aggiornata. Ricarica lo stato corrente.");
    const payload=verify(token,user.id,date);
    const {battle,trainer}=restoreBattle(payload);
    if(battle.ended) return {ok:true,token,view:getDailyRedBattleView(battle,trainer),result:null};
    const requestState=battle.p1.requestState;
    if(choice.type==="move"){
      if(requestState!=="move"||!Number.isInteger(choice.index)||choice.index<0) throw new Error("Mossa non disponibile.");
      const request=battle.p1.activeRequest as unknown as {active?:Array<{moves?:Array<{disabled?:boolean;pp?:number}>;canTerastallize?:string}>}|null;
      const moves=request?.active?.[0]?.moves??[];
      const selected=moves[choice.index];
      if(!selected||selected.disabled||selected.pp===0) throw new Error("Mossa non utilizzabile.");
      const canTera=Boolean(request?.active?.[0]?.canTerastallize);
      if(choice.terastallize&&!canTera)throw new Error("Teracristallizzazione non disponibile.");
      battle.choose("p1","move "+(choice.index+1)+(choice.terastallize?" terastallize":""));
    } else {
      if((requestState!=="switch"&&requestState!=="move")||!Number.isInteger(choice.index)||choice.index<0) throw new Error("Cambio Pokémon non disponibile.");
      const selected=battle.p1.pokemon[choice.index];
      if(!selected||selected.hp<=0||selected.isActive) throw new Error("Pokémon non disponibile per il cambio.");
      battle.choose("p1","switch "+(choice.index+1));
    }
    const aiChoice=chooseDailyRedAiMove(battle,trainer);
    if(aiChoice) battle.choose("p2",aiChoice);
    let result:Record<string,unknown>|null=null;
    let attemptRecorded=payload.attemptRecorded;
    if(battle.ended&&!attemptRecorded){
      const won=battle.winner==="Renqd";
      const fainted=battle.p1.pokemon.filter(pokemon=>pokemon.fainted).map(pokemon=>pokemon.species.name);
      const service=createServiceRoleClient();
      const {data,error}=await service.rpc("renqd_pokemon_record_daily_red_attempt_service",{p_user_id:user.id,
        p_opponent:trainer.name,p_result:won?"win":"loss",p_turns:battle.turn,
        p_survivors:battle.p1.pokemonLeft,p_fainted_pokemon:fainted,
        p_details:{result:won?"win":"loss",opponent:trainer.name,turns:battle.turn,survivors:battle.p1.pokemonLeft,faintedPokemon:fainted,engine:"Pokemon Showdown Gen 9"}
      });
      if(error) throw new Error(error.message);
      result=data as Record<string,unknown>;
      revalidatePath("/pokemon");revalidatePath("/profile");revalidatePath("/profile/pokemon");revalidatePath("/rankings");
      attemptRecorded=true;
    }
    trimBattleLog(battle);
    const nextPayload:BattleTokenPayload={...payload,battle:battle.toJSON(),attemptRecorded};
    const nextToken=sign(nextPayload);
    await saveToken(supabase,payload.date,nextToken,attemptRecorded);
    const attemptCount=await getAttemptCount(supabase,user.id,payload.date);
    return {ok:true,token:nextToken,view:getDailyRedBattleView(battle,trainer),result,attemptCount};
  } catch(error) {
    return {ok:false,error:error instanceof Error?error.message:"Mossa non completata."};
  }
}
