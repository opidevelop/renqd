import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Award, Crown } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Badge={artistId:string;artistName:string;tier:string;score:number;matchesPlayed:number};
type Achievement={code:string;unlockedAt:string;metadata:Record<string,unknown>};
const achievementInfo:Record<string,{title:string;description:string}> = {
 PERFECT_SCORE:{title:"Partita perfetta",description:"Tutte le risposte corrette, senza errori o skip."},
 NO_MISTAKES:{title:"Senza errori",description:"Completa una partita senza risposte sbagliate."},
 SPEED_DEMON:{title:"Fulmine",description:"Almeno 5 risposte corrette a tempo, con bonus velocità elevato."},
 DISCOGRAPHY_MASTER:{title:"Discography Master",description:"Top Fan da almeno 20 brani, almeno 90% corrette e nessun errore o skip."},
 STREAK_MASTER:{title:"Combo Master",description:"Raggiungi una combo di 10 risposte corrette."},
 ULTIMATE_FAN:{title:"Ultimate Fan",description:"Top Fan perfetto su almeno 20 brani con combo di 10."},
 FIRST_CHALLENGE:{title:"Prima sfida",description:"Completa la tua prima partita Soundcheck."},
 ARTIST_COLLECTOR:{title:"Collezionista",description:"Conquista badge per almeno 10 artisti."},
};
const tierLabel=(tier:string)=>({TOP_0_01:"Top 0,01%",TOP_0_1:"Top 0,1%",TOP_1:"Top 1%",TOP_5:"Top 5%",TOP_10:"Top 10%",TOP_25:"Top 25%",TOP_50:"Top 50%",RISING:"In crescita"} as Record<string,string>)[tier]??tier;
const achievementInfo:Record<string,{name:string;description:string}> = {
  PERFECT_SCORE:{name:"Perfect Score",description:"Tutte le risposte corrette, senza skip"},
  SPEED_DEMON:{name:"Speed Demon",description:"Almeno l’80% di risposte rapide su cinque o più brani a tempo"},
  NO_MISTAKES:{name:"No Mistakes",description:"Nessuna risposta errata"},
  DISCOGRAPHY_MASTER:{name:"Discography Master",description:"Almeno 90% in una sfida Top Fan da 20 o più brani"},
  STREAK_MASTER:{name:"Streak Master",description:"Combo di almeno 10 risposte corrette"},
  ULTIMATE_FAN:{name:"Ultimate Fan",description:"Tutti corretti in una sfida Top Fan 20+, combo 10+"},
  FIRST_CHALLENGE:{name:"First Challenge",description:"Prima partita Soundcheck completata"},
  ARTIST_COLLECTOR:{name:"Artist Collector",description:"Badge conquistati per almeno 10 artisti"},
};

export default async function PublicSoundcheckCollection({params}:{params:Promise<{username:string}>}){
  const {username}=await params;
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)redirect("/login");
  const {data:profile}=await supabase.from("public_profiles").select("user_id,username,display_name,is_private").eq("username",username).maybeSingle();
  if(!profile)notFound();
  if(profile.is_private&&profile.user_id!==user.id)notFound();
  const [{data},{data:achievementData}]=await Promise.all([supabase.rpc("renqd_soundcheck_get_profile_badges",{p_username:username}),supabase.rpc("renqd_soundcheck_get_profile_achievements",{p_username:username})]);
  const badges=(data??[]) as Badge[];
  const achievements=(achievementData??[]) as Array<{code:string;unlockedAt:string}>;
  return <main className="soundcheck-profile-page">
    <Link href="/soundcheck" className="soundcheck-back"><ArrowLeft size={15}/> SOUNDcheck</Link>
    <span className="soundcheck-kicker" style={{display:"flex",marginTop:30}}>COLLEZIONE SOUNDCHECK</span>
    <h1>{profile.display_name||profile.username}</h1>
    <div className="soundcheck-panel">
      <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">TOP FAN</span><h2>Artisti conquistati</h2></div><Crown size={18}/></div>
      {badges.length?<div className="soundcheck-profile-badges">{badges.map(badge=><div className="soundcheck-profile-badge" key={badge.artistId}><span><Crown size={17}/></span><div><strong>{badge.artistName}</strong><small>{tierLabel(badge.tier)} · {Number(badge.score).toLocaleString("it-IT")}% · {badge.matchesPlayed} partite</small></div></div>)}</div>:<p className="soundcheck-empty">Questa collezione non contiene ancora badge Top Fan.</p>}
    </div>
    <div className="soundcheck-panel" style={{marginTop:18}}>
      <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">ACHIEVEMENTS</span><h2>Badge speciali</h2></div><Award size={18}/></div>
      {achievements.length?<div className="soundcheck-profile-badges">{achievements.map(item=>{const info=achievementInfo[item.code]??{name:item.code,description:"Achievement Soundcheck"};return <div className="soundcheck-profile-badge" key={item.code}><span><Award size={17}/></span><div><strong>{info.name}</strong><small>{info.description} · {new Date(item.unlockedAt).toLocaleDateString("it-IT")}</small></div></div>;})}</div>:<p className="soundcheck-empty">Nessun achievement speciale sbloccato.</p>}
    </div>
    <div className="soundcheck-panel" style={{marginTop:18}}>
      <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">TRAGUARDI</span><h2>Achievement</h2></div><Crown size={18}/></div>
      {achievements.length?<div className="soundcheck-achievement-grid">{achievements.map(item=>{const info=achievementInfo[item.code]??{title:item.code,description:"Traguardo Soundcheck sbloccato."};return <div className="soundcheck-achievement-card" key={item.code}><span><Crown size={17}/></span><div><strong>{info.title}</strong><small>{info.description}</small><em>{new Date(item.unlockedAt).toLocaleDateString("it-IT")}</em></div></div>;})}</div>:<p className="soundcheck-empty">Nessun achievement sbloccato.</p>}
    </div>
  </main>;
}
