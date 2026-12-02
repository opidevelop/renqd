"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import Link from "next/link";
import { FranchiseBanner } from "@/components/franchise-banner";
import {FranchisePicker} from "@/components/drag-race/franchise-picker";
import {SeasonPicker} from "@/components/drag-race/season-picker";
import {QueenCatalogImage} from "@/components/drag-race/queen-catalog-image";
import {SpotifyPreviewPlayer} from "@/components/drag-race/spotify-preview-player";
import {CatalogReportButton} from "@/components/drag-race/catalog-report-button";
import {createClient} from "@/lib/supabase/client";
import {fetchDynamicLipsyncs,type DynamicLipsync} from "@/lib/drag-race/lipsync-source";
import {useDragRacePreferences} from "@/lib/drag-race/use-preferences";
import {ArrowLeft,Check,SkipForward,Music2,Search,LoaderCircle,PartyPopper} from "lucide-react";
type Franchise={code:string;name:string;region?:string;flag?:string;usage_count?:number};
type Season={id:string;franchise_code:string;season_number:number;name:string;year:number|null};
type Queen={id:string;name:string;aliases:string[];image_url:string|null};
type Lipsync=DynamicLipsync;
type Props={franchises:Franchise[];seasons:Season[];queens:Queen[]};
const norm=(s:string)=>s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"").trim();
export function GuessTheLipsyncGame({franchises,seasons,queens}:Props){
 const [selectedFranchises,setSelectedFranchises]=useState<string[]>(franchises.map(x=>x.code));
 const [selectedSeasons,setSelectedSeasons]=useState<string[]>(seasons.map(s=>s.id));
 const [amount,setAmount]=useState("10");
 const [queue,setQueue]=useState<Lipsync[]>([]);
 const [index,setIndex]=useState(0);
 const [found,setFound]=useState<string[]>([]);
 const [errorSlots,setErrorSlots]=useState<number[]>([]);
 const [errors,setErrors]=useState(0);
 const [skipped,setSkipped]=useState(0);
 const [input,setInput]=useState("");
 const [feedback,setFeedback]=useState<"correct"|"wrong"|null>(null);
 const [revealed,setRevealed]=useState(false);
 const [sessionId,setSessionId]=useState<string|null>(null);
 const [failedPreviewId,setFailedPreviewId]=useState<string|null>(null);
 const [startedAt,setStartedAt]=useState<number|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [showAbandon,setShowAbandon]=useState(false);
 const [finished,setFinished]=useState(false);
 const finishLock=useRef(false);
 const supabase=useMemo(()=>createClient(),[]);const {preferences}=useDragRacePreferences();
 const current=queue[index]??null;

 const queenMap=useMemo(()=>new Map(queens.map(q=>[q.id,q])),[queens]);
 const seasonOptions=seasons.filter(s=>selectedFranchises.includes(s.franchise_code));
 const currentPairs=current?.pairs??(current?[current.queen_ids]:[]);
 const targetSlot=found.length;
 const suggestions=useMemo(()=>{const query=norm(input);if(!query)return[];return queens.filter(q=>!found.includes(q.id)&&(norm(q.name).includes(query)||(q.aliases??[]).some(a=>norm(a).includes(query)))).slice(0,8);},[input,queens,found]);
 const progress=queue.length?Math.round((index/queue.length)*100):0;
 useEffect(()=>{if(found.length===2&&current){const timer=setTimeout(()=>{setIndex(v=>v+1);setFound([]);setErrorSlots([]);setInput("");setFeedback(null);setRevealed(false);},850);return()=>clearTimeout(timer);}},[found,current]);
 useEffect(()=>{if(!queue.length||index<queue.length||finishLock.current||!sessionId)return;finishLock.current=true;const summary={total:queue.length,completed:queue.length-skipped,skipped,errors,percentage:Math.round(((queue.length-skipped)/queue.length)*100),durationSeconds:startedAt?Math.max(0,Math.round((Date.now()-startedAt)/1000)):0};void supabase.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:{queue:queue.map(x=>x.id),index,errors,skipped},p_status:"COMPLETED",p_summary:summary}).then(({error})=>{if(error)setNotice("Partita terminata, ma il riepilogo non è stato salvato.");setFinished(true);});},[index,queue,sessionId,errors,skipped,startedAt,supabase]);

 async function start(){
  const count=Math.max(1,Math.min(200,Number(amount)||1));
  setBusy(true);setNotice("");
  try{
   const {songs}=await fetchDynamicLipsyncs(supabase,{franchiseCodes:selectedFranchises,seasonIds:selectedSeasons,count});
   const chosen=songs.slice(0,count);
   if(!chosen.length){setNotice("Non sono stati trovati lipsync verificati e riproducibili per questi filtri.");setBusy(false);return;}
   const config={franchises:selectedFranchises,seasons:selectedSeasons,seasonIds:selectedSeasons,amount:chosen.length};
   const {data,error}=await supabase.rpc("drag_race_create_session",{p_mode:"GUESS_THE_LIPSYNC",p_config:config,p_state:{queue:chosen.map(x=>x.id),index:0,seasonIds:selectedSeasons}});
   if(error){setNotice("Non è stato possibile avviare e registrare la partita.");setBusy(false);return;}
   finishLock.current=false;setSessionId(data);setStartedAt(Date.now());setQueue(chosen);setIndex(0);setFound([]);setErrorSlots([]);setErrors(0);setSkipped(0);setFinished(false);
  }catch(error){setNotice(error instanceof Error?error.message:"Recupero dei lipsync non riuscito.");}
  setBusy(false);
 }
 async function changeSong(){
  if(!current)return;setBusy(true);setNotice("");
  try{
   const {songs}=await fetchDynamicLipsyncs(supabase,{franchiseCodes:selectedFranchises,seasonIds:selectedSeasons,count:1,excludeSongIds:queue.map(item=>item.id)});
   const replacement=songs[0];
   if(!replacement){setNotice("Non ci sono altri brani verificati e riproducibili per questi filtri.");return;}
   const next=[...queue];next[index]=replacement;setQueue(next);setFailedPreviewId(null);setFound([]);setErrorSlots([]);setInput("");setFeedback(null);setRevealed(false);
  }catch(error){setNotice(error instanceof Error?error.message:"Non è stato possibile trovare un brano alternativo.");}
  finally{setBusy(false);}
 }
 function guess(queen:Queen){
  if(!current||found.includes(queen.id)||feedback)return;
  const correct=found.length===0?currentPairs.some(pair=>pair.includes(queen.id)):currentPairs.some(pair=>pair.includes(found[0])&&pair.includes(queen.id));
  if(correct){setFound(old=>[...old,queen.id]);setFeedback("correct");setInput("");setTimeout(()=>setFeedback(null),650);}
  else{if(!errorSlots.includes(targetSlot)){setErrorSlots(old=>[...old,targetSlot]);setErrors(v=>v+1);}setFeedback("wrong");setTimeout(()=>setFeedback(null),650);}
 }
 function skip(){if(!current)return;setRevealed(true);setSkipped(v=>v+1);setTimeout(()=>{setIndex(v=>v+1);setFound([]);setErrorSlots([]);setInput("");setFeedback(null);setRevealed(false);},1600);}
 async function abandon(){setShowAbandon(false);if(sessionId){await supabase.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:{queue:queue.map(x=>x.id),index,errors,skipped},p_status:"ABANDONED",p_summary:{total:queue.length,completed:index,errors,skipped}});}setQueue([]);setSessionId(null);setFinished(false);}
 if(!queue.length)return <main className={"drag-game-page drag-race-pop-guess-lipsync"+(!preferences.animations_enabled?" drag-no-animations":"")}><Link className="drag-back" href="/drag-race"><ArrowLeft size={16}/> Drag Race</Link><FranchiseBanner bannerId="drag-race-guess-the-lipsync" theme="drag" background="/images/banners/drag-race/dragrace_2.webp" title={<>Guess the <em>Lipsync.</em></>} description="Ascolta la canzone, osserva le due card anonime e indovina le Queen che si sono affrontate." characters={[{src:"/images/banners/drag-race/queens/a-high-resolution-cutout-png-on-a-transparent-chec.webp"}]} />
  <section className="drag-config-card" style={{display:"grid",gridTemplateColumns:"minmax(0,1fr)",gap:22}}><div className="drag-config-block" style={{gridColumn:"1 / -1",width:"100%"}}><h2>Quanti lipsync vuoi indovinare?</h2><input className="drag-number-input" type="number" min="1" max="200" value={amount} onChange={e=>setAmount(e.target.value)}/><small>Puoi scegliere un numero personalizzato, fino a 200 per partita.</small></div><div className="drag-config-block" style={{gridColumn:"1 / -1",width:"100%",order:-1}}><h2>Franchise</h2><FranchisePicker franchises={franchises} selected={selectedFranchises} onChange={next=>{setSelectedFranchises(next);setSelectedSeasons(seasons.filter(s=>next.includes(s.franchise_code)).map(s=>s.id));}} mode="multiple"/></div><div className="drag-config-block" style={{gridColumn:"1 / -1",width:"100%"}}><h2>Stagioni</h2><SeasonPicker seasons={seasonOptions} franchises={franchises.filter(franchise=>selectedFranchises.includes(franchise.code))} selected={selectedSeasons} onChange={setSelectedSeasons}/></div><div className="drag-start-row drag-start-row-centered" style={{gridColumn:"1 / -1"}}><button type="button" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",textAlign:"center",gap:9}} disabled={busy||!selectedFranchises.length||!selectedSeasons.length} onClick={start}>{busy?<LoaderCircle className="spin" size={16}/>:null} Inizia la partita</button></div>{notice&&<p className="drag-notice">{notice}</p>}</section>
 </main>;
 if(finished||index>=queue.length)return <main className={"drag-game-page drag-race-pop-guess-lipsync"+(!preferences.animations_enabled?" drag-no-animations":"")}><Link className="drag-back" href="/drag-race"><ArrowLeft size={16}/> Drag Race</Link><section className="drag-result-card"><PartyPopper size={34}/><span>PARTITA COMPLETATA</span><h1>That’s a <em>wrap!</em></h1><div className="drag-result-stats"><div><strong>{queue.length-skipped}</strong><small>Indovinati</small></div><div><strong>{skipped}</strong><small>Rinunce</small></div><div><strong>{errors}</strong><small>Queen con errori</small></div><div><strong>{Math.round(((queue.length-skipped)/queue.length)*100)}%</strong><small>Risultato</small></div></div><button type="button" onClick={()=>{setQueue([]);setSessionId(null);setNotice("");}}>Nuova partita</button></section></main>;
 
 return <main className={"drag-game-page drag-race-pop-guess-lipsync"+(!preferences.animations_enabled?" drag-no-animations":"")}><Link className="drag-back" href="/drag-race"><ArrowLeft size={16}/> Drag Race</Link><FranchiseBanner bannerId="drag-race-guess-the-lipsync" theme="drag" background="/images/banners/drag-race/dragrace_2.webp" title={<>Who slayed <em>the stage?</em></>} description={`Round ${index+1} of ${queue.length}`} characters={[{src:"/images/banners/drag-race/queens/a-high-resolution-cutout-png-on-a-transparent-chec.webp"}]} /><div className="drag-game-progress"><span style={{width:progress+"%"}}/></div>
  <section className="drag-current-song drag-current-song-redesigned" style={{position:"relative",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",textAlign:"center",gap:10,padding:"30px 24px"}}><div className="drag-song-artwork" style={{width:112,height:112,borderRadius:14,overflow:"hidden",margin:"0 auto",flex:"0 0 auto",display:"grid",placeItems:"center"}}>{current.artwork_url?<img src={current.artwork_url} alt={current.song_title} loading="lazy" style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/>:<Music2 size={30}/>}</div><div className="drag-song-info" style={{width:"100%",display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center",gap:4}}><span style={{letterSpacing:2,fontSize:10,fontWeight:800,color:"#c34a91"}}>NOW PLAYING</span><h2 style={{margin:0}}>{current.song_title}</h2><p style={{margin:0}}>{current.song_artist}</p>{current.preview_url&&<SpotifyPreviewPlayer key={current.id} src={current.preview_url} volume={preferences.sounds_enabled?preferences.player_volume:0} autoPlay={preferences.player_autoplay&&preferences.sounds_enabled}/>}</div>{(!current.preview_url||failedPreviewId===current.id)&&<button type="button" className="drag-song-recovery" onClick={changeSong}><span>Anteprima non disponibile</span><strong>Cambia canzone</strong></button>}<div className="drag-song-actions" style={{position:"absolute",right:16,top:16}}><CatalogReportButton compact entityType="LIPSYNC" entityId={current.id} entityName={current.song_title+" · "+current.song_artist} sourceUrl={current.apple_music_url??current.source_url} sourceVersion={current.source_version}/></div></section>
  {revealed?<section className="drag-queen-reveals">{currentPairs.map((pair,pairIndex)=><div className="drag-queen-pair" key={pairIndex}>{pair.map((id,slot)=>{const q=queenMap.get(id);return <article key={id} className="drag-queen-card is-found"><div className="drag-queen-image" style={{width:"min(100%,190px)",aspectRatio:"1 / 1",height:"auto",margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",borderRadius:16,background:"#faf7fb"}}>{q&&<QueenCatalogImage id={q.id} name={q.name} src={q.image_url} imageStyle={{width:"100%",height:"100%",objectFit:"cover",objectPosition:"center center",display:"block"}}/>}</div><div style={{textAlign:"center"}}><strong>{q?.name??"Queen"}</strong></div><Check size={20}/></article>;})}</div>)}</section>:<section className="drag-queen-pair">{[0,1].map(slot=>{const id=slot===0?found[0]:found[1],q=id?queenMap.get(id):null;const visible=Boolean(q);return <article key={slot} className={"drag-queen-card "+(visible?"is-found":feedback==="wrong"&&targetSlot===slot?"is-wrong":"")}><div className="drag-queen-image" style={{width:"100%",height:190,display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",background:"#faf7fb"}}>{visible&&q?<QueenCatalogImage id={q.id} name={q.name} src={q.image_url} imageStyle={{width:"100%",height:"100%",objectFit:"contain",objectPosition:"center",display:"block"}}/>:<span>?</span>}</div><div style={{textAlign:"center"}}><strong>{visible?q?.name:"Who is this Queen?"}</strong></div>{visible&&<Check size={20}/>}</article>;})}</section>}
   {!revealed&&found.length<2&&<section className="drag-answer-card"><label htmlFor="drag-queen-search">Cerca una Queen</label><div className="drag-search-field-flat" style={{display:"flex",alignItems:"center",width:"100%",border:"1px solid #dfe3ef",borderRadius:14,background:"#fff",padding:"0 14px",gap:10,boxSizing:"border-box"}}><Search size={17}/><input id="drag-queen-search" value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&suggestions[0])guess(suggestions[0]);}} placeholder="Nome o alias della Queen…" autoComplete="off" style={{flex:1,minWidth:0,width:"100%",border:0,outline:"none",boxShadow:"none",background:"transparent",borderRadius:0}}/>{suggestions.length>0&&<div className="drag-suggestions">{suggestions.map(q=><button key={q.id} type="button" onClick={()=>guess(q)}>{q.name}</button>)}</div>}</div><button className="drag-skip" type="button" onClick={skip}><SkipForward size={15}/> Rinuncia</button>{feedback&&<p className={"drag-feedback "+feedback}>{feedback==="correct"?"Correct! You got her.":"Non è la Queen corretta. Riprova!"}</p>}</section>}
  <div className="drag-game-footer"><span>{found.length}/2 Queen indovinate · {errors} errori</span><button type="button" onClick={()=>setShowAbandon(true)}>Abbandona partita</button></div>
  {showAbandon&&<div className="drag-modal-backdrop"><section className="drag-confirm-modal"><h2>Abbandonare la partita?</h2><p>La sessione verrà conservata nella cronologia come interrotta e non contribuirà alle classifiche.</p><div><button onClick={()=>setShowAbandon(false)}>Continua</button><button onClick={()=>void abandon()}>Abbandona</button></div></section></div>}
 </main>;
}
