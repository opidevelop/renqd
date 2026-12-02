"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import { FranchiseBanner } from "@/components/franchise-banner";
import {createClient} from "@/lib/supabase/client";
import {fetchDynamicLipsyncs,type DynamicLipsync} from "@/lib/drag-race/lipsync-source";
import {useDragRacePreferences} from "@/lib/drag-race/use-preferences";
import {FranchisePicker} from "@/components/drag-race/franchise-picker";
import {SeasonPicker} from "@/components/drag-race/season-picker";
import {QueenCatalogImage} from "@/components/drag-race/queen-catalog-image";
import {SpotifyPreviewPlayer} from "@/components/drag-race/spotify-preview-player";
import {CatalogReportButton} from "@/components/drag-race/catalog-report-button";
import {ArrowLeft,ArrowRight,LoaderCircle,RefreshCw,Crown,Check,Search,Music2} from "lucide-react";
type Queen={id:string;name:string;aliases:string[];image_url:string|null;franchiseCodes:string[]};
type Franchise={code:string;name:string;region?:string;flag?:string;usage_count?:number};
type Season={id:string;name:string;franchise_code:string;season_number:number;year:number|null;cast_ids:string[]};
type Song=DynamicLipsync;
type ItunesTrack={trackId:string;title:string;artist:string;previewUrl:string;artworkUrl:string|null;trackUrl:string};
type Match={id:string;a:string|null;b:string|null;songId:string|null;winner:string|null};
type Props={franchises:Franchise[];seasons:Season[];queens:Queen[]};
const shuffle=<T,>(items:T[])=>{const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};
const pickRandom=<T,>(items:T[])=>items.length?items[Math.floor(Math.random()*items.length)]:undefined;
export function SlayoffGame({franchises,seasons,queens}:Props){
 const db=useMemo(()=>createClient(),[]);const {preferences}=useDragRacePreferences();
 const [count,setCount]=useState("8");const [custom,setCustom]=useState("12");const [selectedFranchises,setSelectedFranchises]=useState(franchises.map(x=>x.code));
 const [manual,setManual]=useState(false);const [manualMusic,setManualMusic]=useState(false);const [timeLimit,setTimeLimit]=useState("0");const [selectedMatchId,setSelectedMatchId]=useState<string|null>(null);const [selectedSeasons,setSelectedSeasons]=useState<string[]>(seasons.map(s=>s.id));const [selectedQueens,setSelectedQueens]=useState<string[]>([]);const [search,setSearch]=useState("");const [ordered,setOrdered]=useState<Queen[]>([]);const [dragQueen,setDragQueen]=useState<string|null>(null);
 const [prelim,setPrelim]=useState<Match[]>([]);const [byes,setByes]=useState<string[]>([]);const [rounds,setRounds]=useState<Match[][]>([]);const [third,setThird]=useState<Match|null>(null);const [thirdPlaceIds,setThirdPlaceIds]=useState<string[]>([]);
 const [sessionId,setSessionId]=useState<string|null>(null);const [songs,setSongs]=useState<Song[]>([]);const [busy,setBusy]=useState(false);const [musicQuery,setMusicQuery]=useState("");const [musicResults,setMusicResults]=useState<ItunesTrack[]>([]);const [selectedPlaylist,setSelectedPlaylist]=useState<Song[]>([]);const [musicSearchBusy,setMusicSearchBusy]=useState(false);const [failedPreviewId,setFailedPreviewId]=useState<string|null>(null);const [finished,setFinished]=useState(false);const [phaseIndex,setPhaseIndex]=useState(0);const [notice,setNotice]=useState("");
 const seasonPool=useMemo(()=>seasons.filter(s=>selectedFranchises.includes(s.franchise_code)),[seasons,selectedFranchises]);
 const selectedQueenIds=useMemo(()=>new Set(seasonPool.filter(s=>selectedSeasons.includes(s.id)).flatMap(s=>s.cast_ids??[])),[seasonPool,selectedSeasons]);
 const pool=useMemo(()=>queens.filter(q=>selectedQueenIds.has(q.id)),[queens,selectedQueenIds]);
 useEffect(()=>{
  // eslint-disable-next-line react-hooks/set-state-in-effect -- remove Queen selections that are no longer eligible.
  setSelectedQueens(old=>old.filter(id=>pool.some(q=>q.id===id)));
  // eslint-disable-next-line react-hooks/set-state-in-effect -- remove lineup entries that are no longer eligible.
  setOrdered(old=>old.filter(queen=>pool.some(item=>item.id===queen.id)));
 },[pool]);
 const desired=count==="CUSTOM"?Math.max(4,Math.min(64,Number(custom)||4)):Number(count);const requiredSongs=Math.max(1,desired-1);
 const suggestions=search.trim()?pool.filter(q=>q.name.toLowerCase().includes(search.toLowerCase())||(q.aliases??[]).some(a=>a.toLowerCase().includes(search.toLowerCase()))).slice(0,8):[];
 const songMap=useMemo(()=>new Map(songs.map(song=>[song.id,song])),[songs]);const queenMap=useMemo(()=>new Map(queens.map(q=>[q.id,q])),[queens]);
 function randomSong(available=songs,used=new Set<string>()){const song=pickRandom(available.filter(item=>!used.has(item.id)));if(song)used.add(song.id);return song?.id??null;}
 function buildMain(ids:string[],available=songs,used=new Set<string>()){let current=[...ids];const built:Match[][]=[];let round=1;while(current.length>1){const matches:Match[]=[];for(let i=0;i<current.length;i+=2)matches.push({id:"r"+round+"-"+(i/2),a:current[i]??null,b:current[i+1]??null,songId:randomSong(available,used),winner:null});built.push(matches);current=Array.from({length:current.length/2},()=>"");round++;}return built;}
 async function searchItunes(){const term=musicQuery.trim();if(term.length<2){setNotice("Inserisci almeno due caratteri per cercare un brano.");return;}setMusicSearchBusy(true);setNotice("");try{const response=await fetch("/api/itunes/search?term="+encodeURIComponent(term));const result=await response.json();if(!response.ok)throw new Error(result.error??"Ricerca iTunes non riuscita.");setMusicResults(result.results??[]);}catch(error){setNotice(error instanceof Error?error.message:"Ricerca iTunes non riuscita.");}finally{setMusicSearchBusy(false);}}
 function togglePlaylistTrack(track:ItunesTrack){const id="itunes-"+track.trackId;setSelectedPlaylist(current=>{if(current.some(song=>song.id===id))return current.filter(song=>song.id!==id);if(current.length>=requiredSongs){setNotice("Hai già selezionato tutti i brani necessari per il tabellone.");return current;}const song:Song={id,season_id:"manual-itunes",episode_number:0,song_title:track.title,song_artist:track.artist,queen_ids:[],pairs:[],preview_url:track.previewUrl,apple_music_url:track.trackUrl,artwork_url:track.artworkUrl,source_url:track.trackUrl,source_revision:null,occurrences:[],source_version:"Apple iTunes Search API"};return [...current,song];});}
 async function start(){
  setBusy(true);setNotice("");let participants=manual?ordered.map(q=>q.id):shuffle(pool).slice(0,desired).map(q=>q.id);
  if(manual&&selectedQueens.length!==desired){setNotice("Seleziona esattamente "+desired+" Queen.");setBusy(false);return;}
  if(!manual)participants=shuffle(pool).slice(0,desired).map(q=>q.id);
  if(participants.length!==desired||participants.length<4){setNotice("Numero di Queen non disponibile nel catalogo selezionato.");setBusy(false);return;}

  const power=2**Math.floor(Math.log2(participants.length));const prelimCount=participants.length-power;const needed=participants.length-1;
  let availableSongs:Song[]=[];
  if(manualMusic){availableSongs=selectedPlaylist.slice(0,needed);if(availableSongs.length<needed){setNotice("Seleziona "+needed+" canzoni per i "+needed+" duelli del torneo.");setBusy(false);return;}}
  else{try{const result=await fetchDynamicLipsyncs(db,{franchiseCodes:selectedFranchises,seasonIds:selectedSeasons,count:needed});availableSongs=result.songs;}catch(error){setNotice(error instanceof Error?error.message:"Recupero dei lipsync non riuscito.");setBusy(false);return;}}
  if(availableSongs.length<needed){setNotice("Servono "+needed+" brani distinti per il torneo, ma ne sono stati trovati "+availableSongs.length+". Seleziona altre stagioni o franchise.");setBusy(false);return;}
  setSongs(availableSongs);
  const usedSongs=new Set<string>();
  const preliminary:Match[]=[];for(let i=0;i<prelimCount*2;i+=2)preliminary.push({id:"p-"+(i/2),a:participants[i],b:participants[i+1],songId:randomSong(availableSongs,usedSongs),winner:null});
  const bye=participants.slice(prelimCount*2);const main=prelimCount?[]:buildMain(participants,availableSongs,usedSongs);
  const config={franchises:selectedFranchises,seasons:selectedSeasons,seasonIds:selectedSeasons,participants:participants.length,selection:manual?"MANUAL":"RANDOM",musicSelection:manualMusic?"MANUAL":"RANDOM",manualPlaylist:manualMusic?availableSongs.map(song=>song.id):[],songTimeLimitSeconds:Number(timeLimit)};
  const state={prelim:preliminary,byes:bye,rounds:main,third:null,thirdPlaceIds:[]};
  const {data,error}=await db.rpc("drag_race_create_session",{p_mode:"SLAYOFF",p_config:config,p_state:state});
  if(error){setNotice("Impossibile salvare il torneo.");setBusy(false);return;}
  setSessionId(data);setPrelim(preliminary);setByes(bye);setRounds(main);setThird(null);setThirdPlaceIds([]);setSelectedMatchId(null);setPhaseIndex(preliminary.length?0:1);setFinished(false);setBusy(false);
 }
 function saveState(p:unknown,status="ACTIVE",summary:unknown=null){if(sessionId)void db.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:p,p_status:status,p_summary:summary});}
 function currentMatch():{type:"prelim"|"round";match:Match;round:number;index:number}|null{
  const list=phaseIndex===0?prelim:rounds[phaseIndex-1]??[];
  const chosen=selectedMatchId?list.findIndex(match=>match.id===selectedMatchId&&Boolean(match.a)&&Boolean(match.b)):-1;
  const index=chosen>=0?chosen:list.findIndex(match=>Boolean(match.a)&&Boolean(match.b)&&!match.winner);
  if(index<0)return null;
  return phaseIndex===0?{type:"prelim",match:list[index],round:-1,index}:{type:"round",match:list[index],round:phaseIndex-1,index};
 }
 const active=currentMatch();
 const phaseMatches=phaseIndex===0?prelim:rounds[phaseIndex-1]??[];
 const phaseTitle=phaseIndex===0?"Preliminari":(["Round of 64","Round of 32","Round of 16","Quarti di finale","Semifinali","Finale"][Math.max(0,6-rounds.length+phaseIndex-1)]??("Turno "+phaseIndex));
 const phaseComplete=phaseMatches.length>0&&phaseMatches.every(match=>Boolean(match.winner));
 const nextPhaseAvailable=phaseComplete&&phaseIndex<rounds.length;
 const activeSong=active?songMap.get(active.match.songId??"")??null:null;
 async function changeActiveSong(){if(!active)return;setBusy(true);try{const used=[...prelim,...rounds.flat(),...(third?[third]:[])].filter(match=>match.songId).map(match=>match.songId!);const {songs:alternatives}=await fetchDynamicLipsyncs(db,{franchiseCodes:selectedFranchises,seasonIds:selectedSeasons,count:1,excludeSongIds:used});const next=alternatives.find(song=>!used.includes(song.id));if(!next){setNotice("Non ci sono altri brani verificati e non ancora assegnati per questi filtri.");return;}setSongs(old=>old.some(song=>song.id===next.id)?old:[...old,next]);updateSong(active.match.id,next.id);setFailedPreviewId(null);setNotice("");}catch(error){setNotice(error instanceof Error?error.message:"Non è stato possibile trovare un brano alternativo.");}finally{setBusy(false);}}

 function askWinner(id:string){recordWinner(id);}
 function reconcileRoundEntrants(source:Match[][],roundIndex:number,entrants:string[]){
  const next=source.map(list=>[...list]);
  const existing=next[roundIndex]??[];
  const used=new Set(next.flat().map(match=>match.songId).filter((id):id is string=>Boolean(id)));
  const matches:Match[]=[];
  for(let index=0;index<Math.ceil(entrants.length/2);index++){
   const a=entrants[index*2]??null,b=entrants[index*2+1]??null,previous=existing[index];
   const changed=!previous||previous.a!==a||previous.b!==b;
   matches.push(previous?{...previous,a,b,winner:changed?null:previous.winner}:{id:"r"+(roundIndex+1)+"-"+index,a,b,songId:randomSong(songs,used),winner:null});
  }
  next[roundIndex]=matches;
  for(let round=roundIndex+1;round<next.length;round++){
   const previous=next[round-1],existingRound=next[round]??[],following:Match[]=[];
   for(let index=0;index<Math.ceil(previous.length/2);index++){
    const a=previous[index*2]?.winner??null,b=previous[index*2+1]?.winner??null,oldMatch=existingRound[index];
    const changed=!oldMatch||oldMatch.a!==a||oldMatch.b!==b;
    following.push(oldMatch?{...oldMatch,a,b,winner:changed?null:oldMatch.winner}:{id:"r"+(round+1)+"-"+index,a,b,songId:randomSong(songs,used),winner:null});
   }
   next[round]=following;
  }
  return next;
 }
 function recordWinner(winnerId:string){
  if(!active)return;
  let nextPrelim=prelim,nextRounds=rounds,nextThirdPlaceIds=thirdPlaceIds;const nextThird=null as Match|null;
  if(active.type==="prelim"){
   nextPrelim=prelim.map(match=>match.id===active.match.id?{...match,winner:winnerId}:match);
   if(nextPrelim.every(match=>Boolean(match.winner))){
    const entrants=[...byes,...nextPrelim.map(match=>match.winner!)];
    nextRounds=nextRounds.length?reconcileRoundEntrants(nextRounds,0,entrants):buildMain(entrants,songs,new Set(nextPrelim.map(match=>match.songId).filter((id):id is string=>Boolean(id))));
   }
   setPrelim(nextPrelim);
  }else if(active.type==="round"){
   nextRounds=rounds.map((list,index)=>index===active.round?list.map(match=>match.id===active.match.id?{...match,winner:winnerId}:match):list);
   if(active.round<nextRounds.length-1){
    const direct: string[]=[];
    for(let index=0;index<nextRounds[active.round].length;index++)direct.push(nextRounds[active.round][index].winner??"");
    const following=nextRounds[active.round+1]??[];
    const used=new Set(nextRounds.flat().map(match=>match.songId).filter((id):id is string=>Boolean(id)));
    nextRounds[active.round+1]=Array.from({length:Math.ceil(direct.length/2)},(_,index)=>{
     const a=direct[index*2]||null,b=direct[index*2+1]||null,previous=following[index],changed=!previous||previous.a!==a||previous.b!==b;
     return previous?{...previous,a,b,winner:changed?null:previous.winner}:{id:"r"+(active.round+2)+"-"+index,a,b,songId:randomSong(songs,used),winner:null};
    });
    for(let round=active.round+2;round<nextRounds.length;round++){
     const previous=nextRounds[round-1],existing=nextRounds[round]??[];
     nextRounds[round]=Array.from({length:Math.ceil(previous.length/2)},(_,index)=>{
      const a=previous[index*2]?.winner??null,b=previous[index*2+1]?.winner??null,oldMatch=existing[index],changed=!oldMatch||oldMatch.a!==a||oldMatch.b!==b;
      return oldMatch?{...oldMatch,a,b,winner:changed?null:oldMatch.winner}:{id:"r"+(round+1)+"-"+index,a,b,songId:randomSong(songs,used),winner:null};
     });
    }
   }
   setRounds(nextRounds);
  }
  if(nextRounds.length>=2){
   const semifinals=nextRounds[nextRounds.length-2]??[];
   nextThirdPlaceIds=semifinals.length&&semifinals.every(match=>Boolean(match.winner))
    ?semifinals.map(match=>match.a===match.winner?match.b:match.a).filter((id):id is string=>Boolean(id))
    :[];
   setThirdPlaceIds(nextThirdPlaceIds);
  }
  setThird(nextThird);
  setFinished(false);
  const state={prelim:nextPrelim,byes,rounds:nextRounds,third:nextThird,thirdPlaceIds:nextThirdPlaceIds};
  saveState(state);
  setSelectedMatchId(null);
  setPhaseIndex(active.type==="prelim"?0:active.round+1);
  const final=nextRounds.at(-1)?.[0];
  if(final?.winner){
   const summary={completed:1,wins:1,losses:0,percentage:100,winnerId:final.winner,runnerUpId:final.a===final.winner?final.b:final.a,thirdPlaceIds:nextThirdPlaceIds,prelim:nextPrelim,rounds:nextRounds,third:nextThird};
   saveState(state,"COMPLETED",summary);setFinished(true);
  }
 }
 function reorderQueens(targetId:string){if(!dragQueen||dragQueen===targetId)return;const list=[...ordered];const from=list.findIndex(q=>q.id===dragQueen),to=list.findIndex(q=>q.id===targetId);if(from<0||to<0)return;const [item]=list.splice(from,1);list.splice(to,0,item);setOrdered(list);setDragQueen(null);}
 function toggleQueen(q:Queen){setSelectedQueens(old=>{if(old.includes(q.id)){setOrdered(list=>list.filter(x=>x.id!==q.id));return old.filter(x=>x!==q.id);}if(old.length>=desired)return old;setOrdered(list=>[...list,q]);return[...old,q.id];});}
 function updateSong(matchId:string,songId:string){
  const all=[...prelim,...rounds.flat(),...(third?[third]:[])];
  if(all.some(match=>match.id!==matchId&&match.songId===songId)){setNotice("Questo brano è già assegnato a un altro duello.");return;}
  const nextPrelim=prelim.map(m=>m.id===matchId&&!m.winner?{...m,songId}:m);const nextRounds=rounds.map(list=>list.map(m=>m.id===matchId&&!m.winner?{...m,songId}:m));const nextThird=third?.id===matchId&&!third.winner?{...third,songId}:third;setPrelim(nextPrelim);setRounds(nextRounds);setThird(nextThird);setNotice("");saveState({prelim:nextPrelim,byes,rounds:nextRounds,third:nextThird,thirdPlaceIds});
 }
 function randomizeSongs(){
  const all=[...prelim,...rounds.flat(),...(third?[third]:[])];
  const used=new Set(all.filter(match=>match.winner&&match.songId).map(match=>match.songId!));
  const pool=shuffle(songs.filter(song=>!used.has(song.id)));
  if(pool.length<all.filter(match=>!match.winner).length){setNotice("Non ci sono abbastanza brani distinti per riassegnare tutte le sfide.");return;}
  let index=0;
  const assign=(match:Match)=>match.winner?match:{...match,songId:pool[index++]?.id??null};
  const nextPrelim=prelim.map(assign);const nextRounds=rounds.map(list=>list.map(assign));const nextThird=third?assign(third):null;
  setPrelim(nextPrelim);setRounds(nextRounds);setThird(nextThird);setNotice("");saveState({prelim:nextPrelim,byes,rounds:nextRounds,third:nextThird,thirdPlaceIds});
 }
 function randomizeFutureBracket(){
  const current=phaseIndex===0?prelim:rounds[phaseIndex-1]??[];
  const pending=current.filter(match=>!match.winner&&match.a&&match.b);
  if(pending.length<2){setNotice("Servono almeno due sfide ancora da disputare per riassegnare le coppie.");return;}
  const values=shuffle(pending.flatMap(match=>[match.a!,match.b!]));
  let cursor=0;const replacements=new Map(pending.map(match=>[match.id,{a:values[cursor++]??null,b:values[cursor++]??null}]));
  const nextPhase=current.map(match=>{const replacement=replacements.get(match.id);return replacement?{...match,...replacement}:match;});
  const nextPrelim=phaseIndex===0?nextPhase:prelim;
  const nextRounds=phaseIndex===0?rounds:rounds.map((list,index)=>index===phaseIndex-1?nextPhase:list);
  setPrelim(nextPrelim);setRounds(nextRounds);setSelectedMatchId(null);setNotice("");saveState({prelim:nextPrelim,byes,rounds:nextRounds,third:null,thirdPlaceIds});
 }
 const champion=rounds.at(-1)?.[0]?.winner??null;const runner=rounds.at(-1)?.[0]?.a===champion?rounds.at(-1)?.[0]?.b:rounds.at(-1)?.[0]?.a;
 if(!prelim.length&&!rounds.length)return <main className={"drag-game-page drag-race-pop-slayoff"+(!preferences.animations_enabled?" drag-no-animations":"")}><Link className="drag-back" href="/drag-race/lalaparuza"><ArrowLeft size={16}/> Lalaparuza</Link><FranchiseBanner bannerId="drag-race-slayoff" theme="drag" background="/images/banners/drag-race/dragrace_1.webp" title={<>Slay <em>off.</em></>} description="Un torneo a eliminazione diretta. Scegli il cast, prepara il tabellone e decidi chi avanza." characters={[{src:"/images/banners/drag-race/queens/regina-dorata-con-drappo-arancio.webp"},{src:"/images/banners/drag-race/queens/dc0g3vj-3bc55088-76d4-4ff7-a6d7-68fdf404eb73.webp"}]} /><section className="drag-config-card"><div className="drag-slayoff-config-grid" style={{display:"grid",gridTemplateColumns:"minmax(0,1fr)",gap:22}}><div className="drag-config-block" style={{gridColumn:"1 / -1",width:"100%"}}><h2>Numero di Queen</h2><select className="drag-number-input" value={count} onChange={e=>setCount(e.target.value)}><option value="8">8 Queen</option><option value="16">16 Queen</option><option value="32">32 Queen</option><option value="CUSTOM">Personalizzato</option></select>{count==="CUSTOM"&&<input className="drag-number-input" type="number" min="4" max="64" value={custom} onChange={e=>setCustom(e.target.value)}/>}</div><div className="drag-config-block" style={{gridColumn:"1 / -1",width:"100%",order:-1}}><h2>Franchise</h2><FranchisePicker franchises={franchises} selected={selectedFranchises} onChange={next=>{setSelectedFranchises(next);setSelectedSeasons(seasons.filter(season=>next.includes(season.franchise_code)).map(season=>season.id));}} mode="multiple"/></div><div className="drag-config-block" style={{gridColumn:"1 / -1",width:"100%"}}><h2>Stagioni per le canzoni</h2><SeasonPicker seasons={seasonPool} franchises={franchises.filter(franchise=>selectedFranchises.includes(franchise.code))} selected={selectedSeasons} onChange={setSelectedSeasons}/></div><div className="drag-config-block" style={{gridColumn:"1 / -1",width:"100%"}}><h2>Selezione Queen</h2><label className="drag-check"><input type="checkbox" checked={manual} onChange={e=>setManual(e.target.checked)}/> Selezione manuale</label>{manual&&<><input className="drag-number-input" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cerca Queen o alias…"/><div className="drag-suggestions">{suggestions.map(q=><button key={q.id} onClick={()=>toggleQueen(q)}><QueenCatalogImage id={q.id} name={q.name} src={q.image_url} className="drag-slayoff-queen-thumb"/>{selectedQueens.includes(q.id)?"✓ ":"＋ "}{q.name}</button>)}</div><p>{selectedQueens.length}/{desired} selezionate. Trascina per riordinare.</p><button type="button" className="drag-skip" onClick={()=>setOrdered(shuffle(ordered))}><RefreshCw size={13}/> Randomize ordine</button><div className="drag-chip-list">{ordered.map(q=><button draggable key={q.id} onDragStart={()=>setDragQueen(q.id)} onDragOver={e=>e.preventDefault()} onDrop={()=>reorderQueens(q.id)} className="is-selected"><img className="drag-slayoff-queen-thumb" src={q.image_url??("/api/drag-race/queen-image?id="+encodeURIComponent(q.id))} alt=""/>{q.name}</button>)}</div></>}</div></div><div className="drag-slayoff-compact-settings"><div className="drag-slayoff-music-setting"><label className="drag-check"><input type="checkbox" checked={manualMusic} onChange={e=>{setManualMusic(e.target.checked);setSelectedPlaylist([]);setMusicResults([]);}}/> Selezione manuale della musica</label>{manualMusic&&<div className="drag-slayoff-playlist"><div className="drag-slayoff-itunes-search"><input value={musicQuery} onChange={e=>setMusicQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void searchItunes();}} placeholder="Cerca titolo, artista o brano…"/><button type="button" disabled={musicSearchBusy} onClick={()=>void searchItunes()}>{musicSearchBusy?<LoaderCircle size={14}/>:<Search size={14}/>} Aggiungi</button></div><p>{selectedPlaylist.length}/{requiredSongs} canzoni selezionate · una per ogni duello</p>{musicResults.length>0&&<div className="drag-slayoff-itunes-results">{musicResults.map(track=><button type="button" key={track.trackId} className={selectedPlaylist.some(song=>song.id==="itunes-"+track.trackId)?"is-selected":""} onClick={()=>togglePlaylistTrack(track)}>{track.artworkUrl&&<img src={track.artworkUrl} alt=""/>}<span><strong>{track.title}</strong><small>{track.artist}</small></span><b>{selectedPlaylist.some(song=>song.id==="itunes-"+track.trackId)?"✓":"＋"}</b></button>)}</div>}{selectedPlaylist.length>0&&<div className="drag-slayoff-selected-playlist">{selectedPlaylist.map((song,index)=><div key={song.id}><span>{index+1}. {song.song_title} · {song.song_artist}</span><button type="button" onClick={()=>setSelectedPlaylist(current=>current.filter(item=>item.id!==song.id))} aria-label={"Rimuovi "+song.song_title}>×</button></div>)}</div>}</div>}</div><div className="drag-slayoff-time-setting"><strong>Tempo per duello</strong><div className="drag-slayoff-time-options" role="group" aria-label="Durata anteprima musicale">{[["0","Intera anteprima"],["30","30 sec"],["60","60 sec"],["90","90 sec"]].map(([value,label])=><button type="button" key={value} className={timeLimit===value?"is-selected":""} aria-pressed={timeLimit===value} onClick={()=>setTimeLimit(value)}>{label}</button>)}</div></div></div><div className="drag-start-row" style={{display:"flex",justifyContent:"center",width:"100%"}}><button style={{display:"inline-flex",alignItems:"center",justifyContent:"center",textAlign:"center",gap:9}} disabled={busy||pool.length<desired||!selectedFranchises.length||!selectedSeasons.length||(manualMusic&&selectedPlaylist.length<requiredSongs)} onClick={()=>void start()}>{busy?<LoaderCircle size={16}/>:null} Crea tabellone</button></div>{notice&&<p className="drag-notice">{notice}</p>}</section></main>;
 if(finished)return <main className={"drag-game-page drag-race-pop-slayoff"+(!preferences.animations_enabled?" drag-no-animations":"")}><Link className="drag-back" href="/drag-race/lalaparuza">← Lalaparuza</Link><section className="drag-result-card drag-slayoff-winner-screen"><div className="drag-slayoff-winner-hero"><Crown size={38}/><span>TORNEO COMPLETATO</span><h1>La winner è <em>{queenMap.get(champion??"")?.name??"—"}</em></h1>{champion&&<QueenCatalogImage id={champion} name={queenMap.get(champion)?.name??"Winner"} src={queenMap.get(champion)?.image_url??null} className="drag-slayoff-winner-portrait"/>}</div><div className="drag-slayoff-podium"><div className="drag-slayoff-podium-place first"><span>1°</span>{champion&&<><QueenCatalogImage id={champion} name={queenMap.get(champion)?.name??"Winner"} src={queenMap.get(champion)?.image_url??null}/><strong>{queenMap.get(champion)?.name??"Winner"}</strong></>}</div>{runner&&<div className="drag-slayoff-podium-place second"><span>2°</span><QueenCatalogImage id={runner} name={queenMap.get(runner)?.name??"Queen"} src={queenMap.get(runner)?.image_url??null}/><strong>{queenMap.get(runner)?.name??"Queen"}</strong></div>}{thirdPlaceIds.length>0&&<div className="drag-slayoff-podium-place third"><span>3°</span><div className="drag-slayoff-third-queens">{thirdPlaceIds.map(id=><div key={id}><QueenCatalogImage id={id} name={queenMap.get(id)?.name??"Queen"} src={queenMap.get(id)?.image_url??null}/><strong>{queenMap.get(id)?.name??"Queen"}</strong></div>)}</div></div>}</div><div className="drag-result-stats"><div><strong>{rounds.flat().length+prelim.length+(third?1:0)}</strong><small>Duelli</small></div><div><strong>{champion?1:0}</strong><small>Vincitrice</small></div><div><strong>{thirdPlaceIds.length}</strong><small>Queen al terzo posto</small></div></div><button onClick={()=>{setPrelim([]);setRounds([]);setThird(null);setThirdPlaceIds([]);setSessionId(null);setSelectedMatchId(null);setPhaseIndex(0);setFinished(false);}}>Nuovo torneo</button></section></main>;
 return <main className={"drag-game-page drag-race-pop-slayoff"+(!preferences.animations_enabled?" drag-no-animations":"")}><Link className="drag-back" href="/drag-race/lalaparuza"><ArrowLeft size={16}/> Lalaparuza</Link><FranchiseBanner bannerId="drag-race-slayoff" theme="drag" background="/images/banners/drag-race/dragrace_1.webp" title={<>Choose the <em>slayer.</em></>} description="Slayoff · Torneo" characters={[{src:"/images/banners/drag-race/queens/regina-dorata-con-drappo-arancio.webp"},{src:"/images/banners/drag-race/queens/dc0g3vj-3bc55088-76d4-4ff7-a6d7-68fdf404eb73.webp"}]} />{phaseMatches.length>0&&<section className="drag-slayoff-phase"><header className="drag-slayoff-phase-heading"><span>FASE DEL TORNEO</span><h2>{phaseTitle}</h2><p>{phaseMatches.length} duelli · la sfida attiva è in primo piano</p></header>{active&&<section className="drag-slayoff-active-round">
  <header className="drag-slayoff-active-heading"><span>{active.match.winner?"RISULTATO DEL DUELLO":"DUELLO IN CORSO"}</span><h2>{queenMap.get(active.match.a??"")?.name} <em>vs</em> {queenMap.get(active.match.b??"")?.name}</h2></header>
  <section className="drag-current-song drag-current-song-redesigned drag-slayoff-current-song" style={{position:"relative",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",textAlign:"center",gap:10,padding:"30px 24px"}}>
   <div className="drag-song-artwork" style={{width:112,height:112,borderRadius:14,overflow:"hidden",margin:"0 auto",flex:"0 0 auto",display:"grid",placeItems:"center",background:"#faf7fb"}}>{activeSong?.artwork_url?<img src={activeSong.artwork_url} alt={activeSong.song_title} loading="lazy" style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/>:<Music2 size={30}/>}</div>
   <div className="drag-song-info" style={{width:"100%",display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center",gap:4}}><span style={{letterSpacing:2,fontSize:10,fontWeight:800,color:"#c34a91"}}>NOW PLAYING</span><h2 style={{margin:0}}>{activeSong?.song_title??"Brano non disponibile"}</h2><p style={{margin:0}}>{activeSong?.song_artist??"Artista non disponibile"}</p>{activeSong?.preview_url&&<SpotifyPreviewPlayer key={activeSong.id} src={activeSong.preview_url} volume={preferences.sounds_enabled?preferences.player_volume:0} autoPlay={preferences.player_autoplay&&preferences.sounds_enabled} maxDurationSeconds={Number(timeLimit)||undefined} onError={()=>setFailedPreviewId(activeSong.id)} onCanPlay={()=>setFailedPreviewId(null)}/>}</div>
   {activeSong&&(!activeSong.preview_url||failedPreviewId===activeSong.id)&&<button type="button" className="drag-song-recovery" onClick={changeActiveSong}><span>Anteprima non disponibile</span><strong>Cambia canzone</strong></button>}
   <div className="drag-song-actions" style={{position:"absolute",right:16,top:16}}>{activeSong&&<CatalogReportButton compact entityType="LIPSYNC" entityId={activeSong.id} entityName={activeSong.song_title+" · "+(activeSong.song_artist??"Artista non disponibile")} sourceUrl={activeSong.apple_music_url??activeSong.source_url} sourceVersion={activeSong.source_version}/>}</div>
  </section>
  <section className="drag-queen-pair drag-slayoff-active-queens">{[active.match.a,active.match.b].filter((id):id is string=>Boolean(id)).map(id=>{const queen=queenMap.get(id);const appearances=seasons.filter(season=>season.cast_ids?.includes(id));const franchiseNames=[...new Set(appearances.map(season=>franchises.find(franchise=>franchise.code===season.franchise_code)?.name).filter((name):name is string=>Boolean(name)))];const seasonNames=appearances.map(season=>season.name.split("·").map(part=>part.trim()).filter(Boolean).at(-1)??("Season "+season.season_number));return <article key={id} className="drag-queen-card"><div className="drag-queen-image" style={{width:"min(100%,190px)",aspectRatio:"1 / 1",height:"auto",margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",borderRadius:16,background:"#faf7fb"}}><QueenCatalogImage id={id} name={queen?.name??"Queen"} src={queen?.image_url??null} imageStyle={{width:"100%",height:"100%",objectFit:"cover",objectPosition:"center center",display:"block"}}/></div><div className="drag-queen-copy" style={{display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center",gap:6}}><strong>{queen?.name??"Queen"}</strong><small className="drag-queen-meta">{franchiseNames.join(" · ")||"Franchise non disponibile"}</small><small className="drag-queen-meta">{seasonNames.join(" · ")||"Partecipazioni non disponibili"}</small></div><button type="button" onClick={()=>askWinner(id)}>{active.match.winner===id?<Check size={18}/>: "Shantay"}</button></article>;})}</section>
 </section>}{phaseMatches.filter(match=>!active||match.id!==active.match.id).length>0&&<section className="drag-slayoff-match-list"><h3>Altre sfide della fase</h3>{phaseMatches.filter(match=>!active||match.id!==active.match.id).map(match=><MatchCard key={match.id} match={match} queenMap={queenMap} songMap={songMap} onActivate={()=>{setSelectedMatchId(match.id);setFailedPreviewId(null);setNotice("");}}/>)}</section>}{nextPhaseAvailable&&<div className="drag-slayoff-next-round"><button type="button" onClick={()=>{setPhaseIndex(value=>value+1);setSelectedMatchId(null);setNotice("");}}>Next Round <ArrowRight size={15}/></button></div>}</section>}<div className="drag-slayoff-tools"><button className="drag-skip" type="button" onClick={randomizeFutureBracket}><RefreshCw size={14}/> Randomize tabellone</button><button className="drag-skip" type="button" onClick={randomizeSongs}><RefreshCw size={14}/> Randomize canzoni</button></div></main>;
}
function MatchCard({match,queenMap,songMap,onActivate}:{match:Match;queenMap:Map<string,Queen>;songMap:Map<string,Song>;onActivate:()=>void}){
 const song=songMap.get(match.songId??"");
 return <article className="drag-bracket-match drag-slayoff-upcoming-match">
  <div className="drag-bracket-pair">{([[match.a,"a"],[match.b,"b"]] as const).map(([id,slot])=><div key={slot} className={id&&match.winner===id?"is-found":""}>{id?<><img className="drag-bracket-queen-thumb" src={queenMap.get(id)?.image_url??("/api/drag-race/queen-image?id="+encodeURIComponent(id))} alt=""/>{queenMap.get(id)?.name??"Queen"}</>:"In attesa"}{id&&match.winner===id&&<Check size={13}/>}</div>)}</div>
  {song&&<div className="drag-slayoff-upcoming-song"><strong>{song.song_title}</strong><span>{song.song_artist??"Artista non disponibile"}</span></div>}
  <button type="button" className="drag-slayoff-open-round" onClick={onActivate}>Apri round <ArrowRight size={14}/></button>
 </article>;
}
