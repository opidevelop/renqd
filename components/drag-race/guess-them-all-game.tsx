"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";
import {playPokemonSound,preparePokemonAudio} from "@/lib/pokemon/sounds";
import {usePokemonSoundPreference} from "@/components/pokemon/use-pokemon-sound-preference";
import {FranchisePicker} from "@/components/drag-race/franchise-picker";
import {SeasonPicker} from "@/components/drag-race/season-picker";
import {FranchiseFlag} from "@/components/drag-race/franchise-flag";
import {ArrowLeft,ArrowRight,Search,Lightbulb,PartyPopper,ChevronDown} from "lucide-react";
type Franchise={code:string;name:string;region:string;flag:string;usage_count?:number};
type Season={id:string;franchise_code:string;season_number:number;name:string;year:number|null};
type Appearance={seasonId:string;placement?:string|null};
type Queen={id:string;name:string;aliases:string[];image_url:string|null;franchiseCodes:string[];firstSeason:number;primaryFranchiseCode:string;primarySeasonId:string;appearances:Appearance[]};
type Props={franchises:Franchise[];seasons:Season[];queens:Queen[]};
const norm=(s:string)=>s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"").trim();
const seasonTitle=(season:Season)=>{const parts=season.name.split("·").map(part=>part.trim()).filter(Boolean);return parts.length>1?parts[parts.length-1]:"Season "+season.season_number;};
export function GuessThemAllGame({franchises,seasons,queens}:Props){
 const db=useMemo(()=>createClient(),[]),inputRef=useRef<HTMLInputElement>(null),finishLock=useRef(false),finishRef=useRef<(completed:boolean)=>Promise<void>>(async()=>{}),progressRef=useRef<Record<string,unknown>>({}),saveQueueRef=useRef<Promise<void>>(Promise.resolve());
 const {enabled:soundEnabled}=usePokemonSoundPreference();
 const [selected,setSelected]=useState(franchises.map(x=>x.code)),[selectedSeasons,setSelectedSeasons]=useState(seasons.map(x=>x.id)),[limit,setLimit]=useState("0"),[started,setStarted]=useState(false),[finished,setFinished]=useState(false),[interrupted,setInterrupted]=useState(false);
 const [queue,setQueue]=useState<Queen[]>([]),[found,setFound]=useState<string[]>([]),[errors,setErrors]=useState(0),[hints,setHints]=useState(0),[hintMap,setHintMap]=useState<Record<string,number[]>>({}),[input,setInput]=useState(""),[elapsed,setElapsed]=useState(0),[notice,setNotice]=useState(""),[showExit,setShowExit]=useState(false),[sessionId,setSessionId]=useState<string|null>(null),[hintTarget,setHintTarget]=useState<string|null>(null),[recentlyFoundId,setRecentlyFoundId]=useState<string|null>(null),[collapsedGroups,setCollapsedGroups]=useState<Record<string,boolean>>({}),[activeSeasonId,setActiveSeasonId]=useState<string|null>(seasons[0]?.id??null);
 const franchiseOrder=useMemo(()=>new Map(franchises.map((f,i)=>[f.code,i])),[franchises]);
 const franchiseMap=useMemo(()=>new Map(franchises.map(f=>[f.code,f])),[franchises]);
 const seasonMap=useMemo(()=>new Map(seasons.map(s=>[s.id,s])),[seasons]);
 const groupSeason=useCallback((q:Queen)=>{const candidates=(q.appearances??[]).map(a=>seasonMap.get(a.seasonId)).filter((s):s is Season=>Boolean(s&&selectedSeasons.includes(s.id)));candidates.sort((a,b)=>(franchiseOrder.get(a.franchise_code)??999)-(franchiseOrder.get(b.franchise_code)??999)||a.season_number-b.season_number);return candidates[0]??null;},[seasonMap,selectedSeasons,franchiseOrder]);
 const pool=useMemo(()=>queens.filter(q=>(q.appearances??[]).some(a=>selectedSeasons.includes(a.seasonId))).sort((a,b)=>{const sa=groupSeason(a),sb=groupSeason(b);return(franchiseOrder.get(sa?.franchise_code??"")??999)-(franchiseOrder.get(sb?.franchise_code??"")??999)||(sa?.season_number??999)-(sb?.season_number??999)||a.name.localeCompare(b.name);}),[queens,selectedSeasons,franchiseOrder,groupSeason]);
 const groupedQueue=useMemo(()=>seasons.filter(season=>selectedSeasons.includes(season.id)).map(season=>({key:season.id,franchise:franchiseMap.get(season.franchise_code)??null,season,queens:queue.filter(q=>(q.appearances??[]).some(appearance=>appearance.seasonId===season.id))})).filter(group=>group.queens.length>0).sort((a,b)=>{const aDone=a.queens.every(q=>found.includes(q.id)),bDone=b.queens.every(q=>found.includes(q.id));return Number(aDone)-Number(bDone);}),[seasons,selectedSeasons,franchiseMap,queue,found]);
 const completedGroupKey=groupedQueue.filter(group=>group.queens.every(q=>found.includes(q.id))).map(group=>group.key).join("|");
 useEffect(()=>{
  const completed=completedGroupKey.split("|").filter(Boolean);
  if(!completed.length)return;
  // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronize completed season panels with game progress.
  setCollapsedGroups(current=>{const next={...current};let changed=false;for(const id of completed)if(!next[id]){next[id]=true;changed=true;}return changed?next:current;});
  if(activeSeasonId&&completed.includes(activeSeasonId)){
   const next=groupedQueue.find(group=>!group.queens.every(q=>found.includes(q.id)));
   if(next&&next.key!==activeSeasonId)setActiveSeasonId(next.key);
  }
 },[completedGroupKey,activeSeasonId,groupedQueue,found]);
 const suggestions=useMemo(()=>{const value=norm(input);if(!value)return[];return pool.filter(q=>norm(q.name).includes(value)||(q.aliases??[]).some(a=>norm(a).includes(value))).slice(0,8);},[pool,input]);
 const percent=queue.length?Math.round(found.length/queue.length*100):0;
 const time=String(Math.floor(elapsed/60)).padStart(2,"0")+":"+String(elapsed%60).padStart(2,"0");
 const submit=useCallback((q:Queen)=>{if(!started||found.includes(q.id))return;if(!queue.some(x=>x.id===q.id)){preparePokemonAudio(soundEnabled);playPokemonSound("incorrect",soundEnabled);setErrors(v=>v+1);setInput("");inputRef.current?.focus();return;}preparePokemonAudio(soundEnabled);const nextFound=[...found,q.id];setFound(nextFound);const snapshot={...progressRef.current,found:nextFound};progressRef.current=snapshot;if(sessionId){saveQueueRef.current=saveQueueRef.current.then(async()=>{const {error}=await db.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:snapshot,p_status:"ACTIVE",p_summary:null});if(error)setNotice("Queen indovinata, ma il salvataggio immediato non è riuscito. Riproveremo automaticamente.");}).catch(()=>{setNotice("Queen indovinata, ma il salvataggio immediato non è riuscito. Riproveremo automaticamente.");});}setInput("");requestAnimationFrame(()=>inputRef.current?.focus());},[started,found,queue,soundEnabled,sessionId,db]);
 const submitInput=useCallback(()=>{const value=norm(input);if(!started||!value)return;const exact=pool.find(q=>norm(q.name)===value||(q.aliases??[]).some(alias=>norm(alias)===value));if(exact&&!found.includes(exact.id)){submit(exact);return;}preparePokemonAudio(soundEnabled);playPokemonSound("incorrect",soundEnabled);setErrors(v=>v+1);setInput("");inputRef.current?.focus();},[started,input,pool,found,submit,soundEnabled]);
 useEffect(()=>{const value=norm(input);if(!started||value.length<2)return;const exact=pool.filter(q=>norm(q.name)===value||(q.aliases??[]).some(a=>norm(a)===value));if(exact.length===1&&!found.includes(exact[0].id)){const timer=setTimeout(()=>submit(exact[0]),120);return()=>clearTimeout(timer);}},[input,started,pool,found,submit]);
 const finish=useCallback(async(completed:boolean)=>{if(finishLock.current||!started)return;finishLock.current=true;await saveQueueRef.current;const foundSet=new Set(found),results:Record<string,{guessed:number;total:number}>={ALL:{guessed:found.length,total:queue.length}};for(const code of selected){const group=queue.filter(q=>(q.appearances??[]).some(a=>selectedSeasons.includes(a.seasonId)&&seasonMap.get(a.seasonId)?.franchise_code===code));results[code]={guessed:group.filter(q=>foundSet.has(q.id)).length,total:group.length};}const summary={completed:found.length,total:queue.length,errors,hints,durationSeconds:elapsed,percentage:queue.length?Math.round(found.length/queue.length*100):0,guessedQueenIds:found,franchiseResults:results,hintMap,seasonIds:selectedSeasons};if(!sessionId){setNotice("Sessione cronologia non disponibile. La partita è ancora attiva: riprova a uscire o completarla.");finishLock.current=false;return;}const {error}=await db.rpc("drag_race_finalize_guess_them_all_session",{p_session_id:sessionId,p_state:{queue:queue.map(q=>q.id),found:summary.guessedQueenIds,errors,hints,elapsed,hintMap,seasonIds:selectedSeasons},p_status:completed?"COMPLETED":"ABANDONED",p_summary:summary});if(error){setNotice("Non è stato possibile salvare partita e statistiche: "+error.message);finishLock.current=false;return;}setInterrupted(!completed);setStarted(false);setFinished(true);},[started,found,queue,selected,selectedSeasons,seasonMap,errors,hints,elapsed,hintMap,db,sessionId]);
 useEffect(()=>{finishRef.current=finish;},[finish]);
 const previousFoundRef=useRef<Set<string>>(new Set());
 useEffect(()=>{
  const newlyFound=[...found].find(id=>!previousFoundRef.current.has(id));
  previousFoundRef.current=new Set(found);
  if(!newlyFound)return;
  setRecentlyFoundId(newlyFound);
  playPokemonSound(found.length===queue.length?"complete":"unlock",soundEnabled);
  const timer=window.setTimeout(()=>setRecentlyFoundId(null),950);
  return()=>window.clearTimeout(timer);
 },[found,queue.length,soundEnabled]);
 useEffect(()=>{progressRef.current={queue:queue.map(q=>q.id),found,errors,hints,elapsed,hintMap,seasonIds:selectedSeasons};},[queue,found,errors,hints,elapsed,hintMap,selectedSeasons]);
 useEffect(()=>{if(!started||!sessionId)return;const timer=setInterval(()=>{const snapshot=progressRef.current;saveQueueRef.current=saveQueueRef.current.then(async()=>{const {error}=await db.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:snapshot,p_status:"ACTIVE",p_summary:null});if(error)setNotice("Il salvataggio automatico è in ritardo. I progressi restano in memoria e verranno ritentati.");}).catch(()=>{setNotice("Il salvataggio automatico è in ritardo. I progressi restano in memoria e verranno ritentati.");});},15000);return()=>clearInterval(timer);},[started,sessionId,db]);

 useEffect(()=>{if(!started)return;const timer=setInterval(()=>setElapsed(v=>{const next=v+1;if(Number(limit)>0&&next>=Number(limit)*60)setTimeout(()=>finishRef.current(true),0);return next;}),1000);return()=>clearInterval(timer);},[started,limit]);
 useEffect(()=>{if(started&&queue.length>0&&found.length===queue.length)void finishRef.current(true);},[started,queue.length,found.length]);
 async function start(){if(!pool.length){setNotice("Nessuna Queen disponibile per i franchise selezionati.");return;}setNotice("");const config={franchises:selected,seasonIds:selectedSeasons,timeLimitMinutes:Number(limit),queenCount:pool.length};const initialState={queue:pool.map(q=>q.id),found:[],errors:0,hints:0,elapsed:0,hintMap:{},seasonIds:selectedSeasons};progressRef.current=initialState;saveQueueRef.current=Promise.resolve();const {data,error}=await db.rpc("drag_race_create_session",{p_mode:"GUESS_THEM_ALL",p_config:config,p_state:initialState});if(error||!data){setNotice("Non è stato possibile registrare la partita nella cronologia.");return;}finishLock.current=false;setSessionId(data);setQueue(pool);setFound([]);setErrors(0);setHints(0);setHintMap({});setElapsed(0);setInput("");setFinished(false);setInterrupted(false);setHintTarget(null);setCollapsedGroups({});setActiveSeasonId(selectedSeasons[0]??null);setStarted(true);requestAnimationFrame(()=>inputRef.current?.focus());}
 function reveal(q:Queen){
  if(found.includes(q.id))return;
  const chars=Array.from(q.name),already=hintMap[q.id]??[];
  const remaining=chars.map((char,index)=>({char,index})).filter(({char,index})=>/[\\p{L}\\p{N}]/u.test(char)&&!already.includes(index));
  if(!remaining.length)return;
  // eslint-disable-next-line react-hooks/purity -- randomness is evaluated only after the user requests a hint.
  const next=remaining[Math.floor(Math.random()*remaining.length)].index;
  setHintMap(old=>({...old,[q.id]:[...(old[q.id]??[]),next]}));
  setHints(v=>v+1);
 }
 const navigateSeason=(id:string)=>{setActiveSeasonId(id);document.getElementById("drag-season-"+id)?.scrollIntoView({behavior:"smooth",block:"start"});};
 const renderSeasonNavigation=()=> <nav className="drag-guess-season-nav" aria-label="Navigazione stagioni">{groupedQueue.map(group=><button type="button" key={group.key} className={activeSeasonId===group.key?"is-active":""} onClick={()=>navigateSeason(group.key)}><FranchiseFlag code={group.franchise?.code??""} flag={group.franchise?.flag} label={"Bandiera "+(group.franchise?.name??"franchise")}/> {group.franchise?.name??"Franchise"} · {group.season?seasonTitle(group.season):"Stagione"}</button>)}</nav>;
 useEffect(()=>{if(!activeSeasonId||!selectedSeasons.includes(activeSeasonId)){
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reconcile the active season after the selection changes.
  setActiveSeasonId(selectedSeasons[0]??null);
 }},[selectedSeasons,activeSeasonId]);
 const renderSeasonGroup=(group:{key:string;franchise:Franchise|null;season:Season|null;queens:Queen[]})=>{
  const collapsed=Boolean(collapsedGroups[group.key]),done=group.queens.filter(q=>found.includes(q.id)).length;
  return <section id={"drag-season-"+group.key} className={"drag-guess-season-group"+(done===group.queens.length?" is-complete":"")} key={group.key}>
   <header><button type="button" className="drag-guess-season-toggle" aria-expanded={!collapsed} onClick={()=>setCollapsedGroups(old=>({...old,[group.key]:!old[group.key]}))}>
    <span><FranchiseFlag code={group.franchise?.code??""} flag={group.franchise?.flag} label={"Bandiera "+(group.franchise?.name??"franchise")}/><strong>{group.franchise?.name??"Franchise"} · {group.season?seasonTitle(group.season):"Stagione non disponibile"}</strong></span>
    <small>{done}/{group.queens.length} Queen</small><ChevronDown size={17}/>
   </button></header>
   {!collapsed&&<div className="drag-guess-grid">{group.queens.map(q=>renderQueen(q))}</div>}
  </section>;
 };
 const renderQueen=(q:Queen)=>{
  const isFound=found.includes(q.id),revealed=hintMap[q.id]??[];
  const hint=Array.from(q.name).map((char,index)=>/[\\p{L}\\p{N}]/u.test(char)?(revealed.includes(index)?char:"_"):char).join("");
  return <article key={q.id} className={"drag-guess-card "+(isFound?"is-found":hintTarget===q.id?"is-active":"")+(recentlyFoundId===q.id?" is-recently-found":"")} onClick={()=>{if(!isFound)setHintTarget(hintTarget===q.id?null:q.id);}} role={isFound?undefined:"button"} tabIndex={isFound?undefined:0} aria-expanded={isFound?undefined:hintTarget===q.id} onKeyDown={e=>{if(!isFound&&(e.key==="Enter"||e.key===" ")){e.preventDefault();setHintTarget(hintTarget===q.id?null:q.id);}}}>
   {isFound?<div className="drag-guess-found"><img src={q.image_url??("/api/drag-race/queen-image?id="+encodeURIComponent(q.id))} alt={q.name} loading="lazy" onClick={event=>{event.preventDefault();event.stopPropagation();}}/><strong>{q.name}</strong></div>:<strong aria-label="Queen da indovinare">{revealed.length?hint:"?"}</strong>}
   {!isFound&&hintTarget===q.id&&<button type="button" onClick={e=>{e.stopPropagation();reveal(q);setHintTarget(null);}}><Lightbulb size={13}/> Indizio</button>}
  </article>;
 };
 if(!started&&!finished)return <main className="drag-game-page drag-race-pop-guess"><Link className="drag-back" href="/drag-race"><ArrowLeft size={16}/> Drag Race</Link><header className="drag-game-heading"><span>DRAG RACE · GUESS THEM ALL</span><h1>Name <em>’Em All.</em></h1><p>Riconosci tutte le Queen dei franchise selezionati. Una sola card per Queen, anche se ha partecipato a più stagioni.</p></header><section className="drag-config-card"><div className="drag-config-block"><h2>Franchise</h2><FranchisePicker franchises={franchises} selected={selected} onChange={next=>{setSelected(next);const eligible=seasons.filter(season=>next.includes(season.franchise_code));setSelectedSeasons(current=>[...eligible.filter(season=>current.includes(season.id)).map(season=>season.id),...eligible.filter(season=>!current.includes(season.id)).map(season=>season.id)]);}} mode="multiple"/></div><div className="drag-config-block"><h2>Stagioni</h2><SeasonPicker seasons={seasons} franchises={franchises.filter(franchise=>selected.includes(franchise.code))} selected={selectedSeasons} onChange={setSelectedSeasons}/></div><div className="drag-config-block"><h2>Limite di tempo</h2><div className="drag-time-options" role="group" aria-label="Limite di tempo">{[["0","Nessun limite"],["5","5 min"],["10","10 min"],["15","15 min"],["30","30 min"],["60","60 min"]].map(([value,label])=><button type="button" key={value} className={limit===value?"is-selected":""} aria-pressed={limit===value} onClick={()=>setLimit(value)}>{label}</button>)}</div></div><div className="drag-start-row"><button type="button" onClick={start} style={{display:"inline-flex",alignItems:"center",justifyContent:"center",textAlign:"center",width:"min(100%,360px)"}}>Inizia partita</button></div>{notice&&<p className="drag-notice">{notice}</p>}</section></main>;
 if(finished)return <main className="drag-game-page drag-race-pop-guess"><Link className="drag-back" href="/drag-race">← Drag Race</Link><section className="drag-result-card"><PartyPopper size={34}/><span>{interrupted?"PARTITA INTERROTTA":"PARTITA COMPLETATA"}</span><h1>{percent===100?"You slayed":"Good game, queen."}</h1><div className="drag-result-stats"><div><strong>{found.length}/{queue.length}</strong><small>Queen trovate</small></div><div><strong>{percent}%</strong><small>Risultato</small></div><div><strong>{errors}</strong><small>Errori</small></div><div><strong>{hints}</strong><small>Aiuti</small></div></div><p>Tempo: {time}</p><div className="drag-missing-list"><strong>Queen mancanti</strong>{queue.filter(q=>!found.includes(q.id)).map(q=><span key={q.id}>{q.name}</span>)}</div><button onClick={()=>{setFinished(false);setQueue([]);setNotice("");}}>Nuova partita</button></section>{renderSeasonNavigation()}<section className="drag-guess-groups">{groupedQueue.map(renderSeasonGroup)}</section></main>;
 return <main className="drag-game-page drag-race-pop-guess"><Link className="drag-back" href="/drag-race"><ArrowLeft size={16}/> Drag Race</Link><header className="drag-game-top"><div><span>GUESS THEM ALL</span><h1>Find every <em>Queen.</em></h1></div><div className="drag-game-count">{time}<small> · {percent}%</small></div></header><div className="drag-game-progress"><span style={{width:percent+"%"}}/></div><div className="drag-guess-topline"><span>{found.length} / {queue.length} Queen trovate</span><span>{errors} errori · {hints} aiuti</span></div><section className="drag-answer-card drag-answer-card-sticky"><label htmlFor="drag-guess-input">Scrivi il nome di una Queen</label><div className="drag-search-field"><Search size={17}/><input ref={inputRef} id="drag-guess-input" value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();submitInput();}}} placeholder="Nome o alias…" autoComplete="off"/><button type="button" onClick={submitInput} disabled={!input.trim()} aria-label="Invia risposta"><ArrowRight size={17}/></button></div>{suggestions.length>0&&<div className="drag-suggestions">{suggestions.map(q=><button key={q.id} onClick={()=>submit(q)}>{q.name}</button>)}</div>}</section>{renderSeasonNavigation()}<section className="drag-guess-groups">{groupedQueue.map(renderSeasonGroup)}</section><div className="drag-game-footer"><span>Tempo {time}</span><button onClick={()=>setShowExit(true)}>Esci dalla partita</button></div>{showExit&&<div className="drag-modal-backdrop"><section className="drag-confirm-modal"><h2>Uscire dalla partita?</h2><p>La partita verrà salvata nella cronologia come interrotta, con le Queen trovate, gli aiuti e gli errori registrati fino a questo momento.</p><div><button onClick={()=>setShowExit(false)}>Continua</button><button onClick={()=>{setShowExit(false);void finish(false);}}>Esci</button></div></section></div>}{notice&&<p className="drag-notice">{notice}</p>}</main>;
}
