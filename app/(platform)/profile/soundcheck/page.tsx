import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Award, Crown, Music2, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Stats = {
  modes?: Array<{mode:string;matchesPlayed:number;totalScore:number;bestScore:number;correct:number;wrong:number;skipped:number;bestCombo:number}>;
  favouriteGenres?: Array<{genre:string;matchesSelected:number}>;
  recentResults?: Array<{id:string;mode:string;gameType:string;score:number;correct:number;wrong:number;skipped:number;bestCombo:number;normalizedScore:number|null;tier:string|null;createdAt:string}>;
  achievements?: Array<{code:string;unlockedAt:string;metadata:Record<string,unknown>}>;
};
type Badge = {artistId:string;artistName:string;tier:string;score:number;matchesPlayed:number};
type Achievement = {code:string;unlockedAt:string;metadata:Record<string,unknown>};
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
const number=(value:number)=>Number(value??0).toLocaleString("it-IT",{maximumFractionDigits:2});
const achievementInfo:Record<string,{name:string;description:string}> = {
  PERFECT_SCORE:{name:"Perfect Score",description:"Completa una partita senza errori o brani saltati"},
  SPEED_DEMON:{name:"Speed Demon",description:"Rispondi rapidamente ad almeno l’80% di cinque o più brani a tempo"},
  NO_MISTAKES:{name:"No Mistakes",description:"Completa una sfida senza risposte errate"},
  DISCOGRAPHY_MASTER:{name:"Discography Master",description:"Raggiungi almeno il 90% in una sfida Top Fan da 20 o più brani"},
  STREAK_MASTER:{name:"Streak Master",description:"Raggiungi una combo di almeno 10 risposte corrette"},
  ULTIMATE_FAN:{name:"Ultimate Fan",description:"Indovina tutti i brani in una sfida Top Fan da 20+, con combo 10+"},
  FIRST_CHALLENGE:{name:"First Challenge",description:"Completa la tua prima partita Soundcheck"},
  ARTIST_COLLECTOR:{name:"Artist Collector",description:"Conquista badge per almeno 10 artisti"},
};

export default async function SoundcheckProfilePage(){
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)redirect("/login");
  const [{data:statsData},{data:badgesData},{data:profile}]=await Promise.all([
    supabase.rpc("renqd_soundcheck_get_my_stats"),
    supabase.rpc("renqd_soundcheck_get_my_badges"),
    supabase.from("public_profiles").select("username,display_name").eq("user_id",user.id).maybeSingle(),
  ]);
  const stats=(statsData??{}) as Stats;
  const badges=(badgesData??[]) as Badge[];
  const achievementsData = profile?.username ? await supabase.rpc("renqd_soundcheck_get_profile_achievements",{p_username:profile.username}) : {data:[]};
  const achievements=(achievementsData.data??[]) as Achievement[];
  const modes=stats.modes??[];
  const totalMatches=modes.reduce((sum,item)=>sum+Number(item.matchesPlayed),0);
  const totalCorrect=modes.reduce((sum,item)=>sum+Number(item.correct),0);
  const bestCombo=Math.max(0,...modes.map(item=>Number(item.bestCombo)));
  const username=profile?.username??"player";
  return <main className="soundcheck-profile-page">
    <Link href="/soundcheck" className="soundcheck-back"><ArrowLeft size={15}/> SOUNDcheck</Link>
    <span className="soundcheck-kicker" style={{display:"flex",marginTop:30}}>LA TUA COLLEZIONE MUSICALE</span>
    <h1>{profile?.display_name||username}</h1>
    <div className="soundcheck-profile-grid">
      <div className="soundcheck-profile-card"><strong>{totalMatches}</strong><small>Partite completate</small></div>
      <div className="soundcheck-profile-card"><strong>{totalCorrect}</strong><small>Risposte corrette</small></div>
      <div className="soundcheck-profile-card"><strong>{bestCombo}</strong><small>Miglior combo</small></div>
    </div>
    <div className="soundcheck-panel" style={{marginTop:18}}>
      <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">TOP FAN</span><h2>Badge per artista</h2></div><Crown size={18}/></div>
      {badges.length? <div className="soundcheck-profile-badges">{badges.map(badge=><div className="soundcheck-profile-badge" key={badge.artistId}><span><Crown size={17}/></span><div><strong>{badge.artistName}</strong><small>{tierLabel(badge.tier)} · {number(badge.score)}% · {badge.matchesPlayed} partite</small></div></div>)}</div>:<p className="soundcheck-empty">Non hai ancora conquistato badge. Completa una partita Top Fan per iniziare la tua collezione.</p>}
    </div>
    <div className="soundcheck-panel" style={{marginTop:18}}>
      <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">ACHIEVEMENTS</span><h2>Badge speciali</h2></div><Award size={18}/></div>
      {stats.achievements?.length ? <div className="soundcheck-profile-badges">{stats.achievements.map(item=>{const info=achievementInfo[item.code]??{name:item.code,description:"Achievement Soundcheck"};return <div className="soundcheck-profile-badge" key={item.code}><span><Award size={17}/></span><div><strong>{info.name}</strong><small>{info.description} · {new Date(item.unlockedAt).toLocaleDateString("it-IT")}</small></div></div>;})}</div> : <p className="soundcheck-empty">Gli achievement speciali si sbloccano completando sfide e record Soundcheck.</p>}
    </div>
    <div className="soundcheck-panel" style={{marginTop:18}}>
      <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">TRAGUARDI</span><h2>Achievement sbloccati</h2></div><Trophy size={18}/></div>
      {achievements.length ? <div className="soundcheck-achievement-grid">{achievements.map(item=>{const info=achievementInfo[item.code]??{title:item.code,description:"Traguardo Soundcheck sbloccato."};return <div className="soundcheck-achievement-card" key={item.code}><span><Trophy size={17}/></span><div><strong>{info.title}</strong><small>{info.description}</small><em>{new Date(item.unlockedAt).toLocaleDateString("it-IT")}</em></div></div>;})}</div> : <p className="soundcheck-empty">Completa sfide e raggiungi traguardi per sbloccare gli achievement.</p>}
    </div>
    <div className="soundcheck-lower-grid" style={{maxWidth:"none",marginTop:18}}>
      <div className="soundcheck-panel"><div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">ASCOLTI E PREFERENZE</span><h2>Generi preferiti</h2></div><Music2 size={17}/></div>
        {stats.favouriteGenres?.length?<div className="soundcheck-profile-badges">{stats.favouriteGenres.map(item=><div className="soundcheck-profile-badge" key={item.genre}><span><Music2 size={16}/></span><div><strong>{item.genre}</strong><small>{item.matchesSelected} selezioni di partita</small></div></div>)}</div>:<p className="soundcheck-empty">I generi selezionati nelle tue partite appariranno qui.</p>}
      </div>
      <div className="soundcheck-panel"><div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">RECORD PERSONALI</span><h2>Le tue statistiche</h2></div><Trophy size={17}/></div>
        {modes.length?modes.map(item=><div className="soundcheck-profile-result" key={item.mode}><strong>{item.mode==="TOP_FAN"?"Top Fan":"Guess the Song"}</strong><span>{number(item.bestScore)} pt record</span><small>{item.matchesPlayed} partite · {item.correct} corrette · combo ×{item.bestCombo}</small></div>):<p className="soundcheck-empty">Completa una partita per registrare i tuoi record.</p>}
      </div>
    </div>
    <div className="soundcheck-panel" style={{marginTop:18}}><div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">CRONOLOGIA</span><h2>Ultime partite</h2></div></div>
      {stats.recentResults?.length? <div className="soundcheck-profile-results">{stats.recentResults.map(result=><div className="soundcheck-profile-result" key={result.id}><strong>{result.mode==="TOP_FAN"?"Top Fan":"Guess the Song"} · {result.gameType==="SOLO"?"Solo":result.gameType==="BATTLE_ROYALE"?"Battle Royale":"Parallel Play"}</strong><span>{number(result.score)} pt</span><small>{new Date(result.createdAt).toLocaleDateString("it-IT")} · {result.correct} corrette · {result.wrong} errori · {result.skipped} skip · combo ×{result.bestCombo}{result.tier?" · "+result.tier:""}</small></div>)}</div>:<p className="soundcheck-empty">Nessuna partita completata.</p>}
    </div>
    <div style={{marginTop:20}}><Link href={"/u/"+username+"/soundcheck"} className="soundcheck-secondary-button">VISUALIZZA LA COLLEZIONE PUBBLICA <ArrowLeft size={14}/></Link></div>
  </main>;
}
