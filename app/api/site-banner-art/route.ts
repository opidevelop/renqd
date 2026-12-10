import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
type Settings=Record<string,Record<string,unknown>>;
function validSegments(value:unknown):boolean{
 if(!Array.isArray(value)||value.length>80)return false;
 return value.every(segment=>{
  if(!segment||typeof segment!=="object"||Array.isArray(segment))return false;
  const item=segment as Record<string,unknown>;
  return typeof item.text==="string"&&item.text.length<=500&&(item.color===undefined||typeof item.color==="string"&&/^#[0-9a-fA-F]{6}$/.test(item.color));
 });
}
function valid(v:unknown):v is Settings{
 if(!v||typeof v!=="object"||Array.isArray(v)||JSON.stringify(v).length>60000)return false;
 for(const [id,slots] of Object.entries(v as Settings)){
  if(!/^[a-z0-9-]{3,80}$/.test(id)||!slots||typeof slots!=="object"||Array.isArray(slots))return false;
  for(const [slot,raw] of Object.entries(slots)){
   if(!["$banner","1","2","3","4"].includes(slot)||!raw||typeof raw!=="object"||Array.isArray(raw))return false;
   const x=raw as Record<string,unknown>;
   if(slot==="$banner"){
    if(x.backgroundColor!==undefined&&(typeof x.backgroundColor!=="string"||!/^#[0-9a-fA-F]{6}$/.test(x.backgroundColor)))return false;
    if(x.backgroundImage!==undefined&&(typeof x.backgroundImage!=="string"||(!x.backgroundImage.startsWith("https://")&&!x.backgroundImage.startsWith("/images/"))))return false;
    if(x.segments!==undefined&&!validSegments(x.segments))return false;
    if(x.subtitle!==undefined&&(typeof x.subtitle!=="string"||x.subtitle.length>500))return false;
    if(x.textX!==undefined&&(typeof x.textX!=="number"||x.textX< -30||x.textX>30))return false;
    if(x.textY!==undefined&&(typeof x.textY!=="number"||x.textY< -40||x.textY>40))return false;
   }else{
    if(x.src!==undefined&&(typeof x.src!=="string"||(!x.src.startsWith("https://")&&!x.src.startsWith("/images/"))))return false;
    if(x.x!==undefined&&(typeof x.x!=="number"||x.x< -100||x.x>100))return false;
    if(x.y!==undefined&&(typeof x.y!=="number"||x.y< -100||x.y>100))return false;
    if(x.zoom!==undefined&&(typeof x.zoom!=="number"||x.zoom<.5||x.zoom>2.8))return false;
    if(x.order!==undefined&&(typeof x.order!=="number"||!Number.isInteger(x.order)||x.order<1||x.order>99))return false;
   }
  }
 }return true;
}
export async function GET(){const db=await createClient();const {data,error}=await db.from("site_visual_settings").select("value").eq("key","banner_art").maybeSingle();if(error)return NextResponse.json({error:"Impostazioni grafiche non disponibili."},{status:500});return NextResponse.json({settings:data?.value??{}},{headers:{"Cache-Control":"no-store"}});}
export async function PUT(request:Request){const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)return NextResponse.json({error:"Accesso richiesto."},{status:401});const {data:profile}=await db.from("profiles").select("role,status").eq("id",user.id).maybeSingle();if(profile?.status!=="APPROVED"||!["OWNER","ADMIN"].includes(profile.role??""))return NextResponse.json({error:"Solo OWNER e ADMIN approvati possono modificare i banner."},{status:403});const body=await request.json().catch(()=>null);if(!body||!valid(body.settings))return NextResponse.json({error:"Configurazione non valida."},{status:400});const {error}=await db.from("site_visual_settings").upsert({key:"banner_art",value:body.settings,updated_at:new Date().toISOString()},{onConflict:"key"});if(error)return NextResponse.json({error:"Salvataggio non riuscito."},{status:500});return NextResponse.json({ok:true});}
