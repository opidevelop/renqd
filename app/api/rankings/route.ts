import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAccountAccess } from "@/lib/supabase/authorization";
import { normalizeRenqPublication } from "@/lib/renq-publication";

type ItemInput={id:string;title:string;subtitle?:string;imageUrl?:string;previewUrl?:string;appleMusicUrl?:string;spotifyUrl?:string;source?:"catalog"|"manual";payload?:unknown};
const modeMap:Record<string,string>={renq:"RENQ",battle:"BATTLE_RENQ",speed:"SPEED_RENQ",grade:"GRADE"};
const categoryMap:Record<string,string>={music:"MUSIC",games:"VIDEOGAME",film:"CINEMA",books:"BOOK",sport:"OTHER",food:"OTHER",travel:"OTHER",custom:"CUSTOM"};
function jsonError(message:string,status=400){return NextResponse.json({error:message},{status});}
function validHttpsUrl(value:unknown):value is string{if(typeof value!=="string"||value.length>2048)return false;try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password;}catch{return false;}}
export async function POST(request:Request){
 const supabase=await createClient();const {user,status}=await getAccountAccess(supabase);if(!user)return jsonError("Sessione scaduta. Accedi di nuovo.",401);if(status!=="APPROVED")return jsonError("Account non ancora abilitato.",403);
 const body=await request.json().catch(()=>null);if(!body)return jsonError("Richiesta non valida.");
 if(body.action==="delete-all-drafts"){
  const {data:deletedCount,error}=await supabase.rpc("renqd_soft_delete_all_drafts");
  if(error)return jsonError(error.message,error.code==="42501"?403:500);
  return NextResponse.json({ok:true,deletedCount:Number(deletedCount??0)});
 }
 if(body.action==="restore-all-renqs"){
  const {data:restoredCount,error}=await supabase.rpc("renqd_restore_all_rankings");
  if(error)return jsonError(error.message,error.code==="42501"?403:500);
  return NextResponse.json({ok:true,restoredCount:Number(restoredCount??0)});
 }
 if(body.action==="empty-trash"){
  const {data,error}=await ...[truncated]