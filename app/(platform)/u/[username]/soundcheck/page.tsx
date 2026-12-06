import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Crown } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Badge={artistId:string;artistName:string;tier:string;score:number;matchesPlayed:number};
const tierLabel=(tier:string)=>({TOP_0_01:"Top 0,01%",TOP_0_1:"Top 0,1%",TOP_1:"Top 1%",TOP_5:"Top 5%",TOP_10:"Top 10%",TOP_25:"Top 25%",TOP_50:"Top 50%",RISING:"In crescita"} as Record<string,string>)[tier]??tier;

export default async function PublicSoundcheckCollection({params}:{params:Promise<{username:string}>}){
  const {username}=await params;
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)redirect("/login");
  const {data:profile}=await supabase.from("public_profiles").select("user_id,username,display_name,is_private").eq("username",username).maybeSingle();
  if(!profile)notFound();
  if(profile.is_private&&profile.user_id!==user.id)notFound();
  const {data}=await supabase.rpc("renqd_soundcheck_get_profile_badges",{p_username:username});
  const badges=(data??[]) as Badge[];
  return <main className="soundcheck-profile-page">
    <Link href="/soundcheck" className="soundcheck-back"><ArrowLeft size={15}/> SOUNDcheck</Link>
    <span className="soundcheck-kicker" style={{display:"flex",marginTop:30}}>COLLEZIONE SOUNDCHECK</span>
    <h1>{profile.display_name||profile.username}</h1>
    <div className="soundcheck-panel">
      <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">TOP FAN</span><h2>Artisti conquistati</h2></div><Crown size={18}/></div>
      {badges.length?<div className="soundcheck-profile-badges">{badges.map(badge=><div className="soundcheck-profile-badge" key={badge.artistId}><span><Crown size={17}/></span><div><strong>{badge.artistName}</strong><small>{tierLabel(badge.tier)} · {Number(badge.score).toLocaleString("it-IT")}% · {badge.matchesPlayed} partite</small></div></div>)}</div>:<p className="soundcheck-empty">Questa collezione non contiene ancora badge Top Fan.</p>}
    </div>
  </main>;
}
