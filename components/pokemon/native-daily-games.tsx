"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { getPokemonDailyProgressAction, savePokemonDailyProgressAction, recordPokemonDailyResultAction, recordPokemonDailyRedAttemptAction, getPokemonDailyRedAttemptCountAction } from "@/app/(platform)/pokemon/daily-actions";
import { createDokuState, generateDokuPuzzle, submitDokuAnswer, scoreDokuCompletion, type DokuState } from "@/lib/pokemon/native-games";
import { createConnectionsState, generateConnectionsPuzzle, submitConnectionsGuess, getConnectionsHint, scoreConnectionsCompletion, getConnectionsArchiveDates, type ConnectionsState } from "@/lib/pokemon/native-connections";
import { searchPokemonSpecies, normalizePokemonName, type PokemonCatalog, type PokemonSpecies } from "@/lib/pokemon/catalog";

type Mode = "DOKU" | "CONNECTIONS" | "DAILY_RED";
export function NativePokemonDailyGame({ mode, challengeDate }: { mode: Mode; challengeDate: string }) {
  const [catalog, setCatalog] = useState<PokemonCatalog | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    fetch("/data/pokemon/catalog.json").then(r => { if (!r.ok) throw new Error("Pokédex non disponibile"); return r.json(); })
      .then((data: PokemonCatalog) => { if (alive) setCatalog(data); }).catch((e: Error) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, []);
  if (mode === "DAILY_RED") return <DailyRed date={challengeDate} />;
  if (!catalog) return <main className="pokemon-page native-game-page"><p>{error || "Caricamento Pokédex…"}</p></main>;
  return mode === "DOKU" ? <Doku catalog={catalog} date={challengeDate} /> : <Connections catalog={catalog} date={challengeDate} />;
}

function Doku({ catalog, date }: { catalog: PokemonCatalog; date: string }) {
  const puzzle = useMemo(() => generateDokuPuzzle(catalog, date), [catalog, date]);
  const [state, setState] = useState<DokuState>(() => createDokuState());
  const [cell, setCell] = useState<[number, number] | null>(null);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState("");
  const [notice, setNotice] = useState("");
  const [popularity,setPopularity]=useState<Record<number,number>>({});
  const [popularitySnapshotSize,setPopularitySnapshotSize]=useState(0);
  const [popularityLoaded,setPopularityLoaded]=useState(false);
  const [hydrated,setHydrated]=useState(false);
  const recorded=useRef(false);
  useEffect(()=>{let alive=true;getPokemonDailyProgressAction("DOKU",date).then(r=>{if(!alive)return;if(r.ok&&r.state&&typeof r.state==="object"&&"answers" in r.state)setState(r.state as DokuState);setHydrated(true);});return()=>{alive=false;};},[date]);
  useEffect(()=>{let alive=true;fetch("/api/pokemon/popularity").then(r=>r.ok?r.json():Promise.reject(new Error("Usage snapshot unavailable"))).then((data:{ranks?:Record<string,number>;snapshotSize?:number})=>{if(!alive)return;const byId:Record<number,number>={};for(const species of catalog.species){const rank=data.ranks?.[normalizePokemonName(species.nameEn)]??data.ranks?.[normalizePokemonName(species.name)];if(typeof rank==="number")byId[species.id]=rank;}setPopularity(byId);setPopularitySnapshotSize(Number(data.snapshotSize??0));setPopularityLoaded(true);}).catch(()=>{if(alive){setPopularity({});setPopularitySnapshotSize(0);setPopularityLoaded(true);}});return()=>{alive=false;};},[catalog]);
  useEffect(()=>{if(hydrated)void savePokemonDailyProgressAction("DOKU",date,state as unknown as Record<string,unknown>);},[hydrated,date,state]);
  useEffect(()=>{if(!hydrated||!popularityLoaded||recorded.current||state.status==="IN_PROGRESS")return;recorded.current=true;const won=state.status==="WON";void recordPokemonDailyResultAction("DOKU",won?scoreDokuCompletion(state,popularity,popularitySnapshotSize):0,true,{correct:Object.keys(state.answers).length,mistakes:state.mistakes,won,answers:state.answers,popularitySource:"Smogon Gen 9 OU usage",popularitySnapshotSize});},[hydrated,popularityLoaded,state,popularity,popularitySnapshotSize]);
  const results = useMemo(() => searchPokemonSpecies(catalog.species, query, 8), [catalog, query]);
  const chosen = results.find(p => normalizePokemonName(p.name) === normalizePokemonName(query) || normalizePokemonName(p.nameEn) === normalizePokemonName(query));
  const score = scoreDokuCompletion(state, popularity, popularitySnapshotSize);
  function confirm(pokemon: PokemonSpecies) {
    if (!cell) return;
    const result = submitDokuAnswer(catalog, puzzle, state, cell[0], cell[1], { speciesId: pokemon.id, formId: form ? Number(form) : null });
    setState(result.state);
    setNotice(result.correct ? "Risposta corretta!" : result.reason === "DUPLICATE" ? "Pokémon già utilizzato." : "Risposta errata: tentativo consumato.");
    if (result.correct) { setCell(null); setQuery(""); setForm(""); }
  }
  return <main className="pokemon-page native-game-page">
    <header className="pokemon-favourite-heading"><div><span className="pokemon-page-eyebrow">RENQD × POKÉMON · DAILY PUZZLE</span><h1>Pokédoku</h1><p>Completa la griglia 3×3. Ogni Pokémon può essere usato una sola volta: hai nove tentativi globali.</p></div><div className="native-game-counter"><strong>{9-state.attemptsUsed}</strong><span>tentativi rimasti</span></div></header>
    <div className="native-doku-board"><div className="native-doku-corner">POKÉDOKU</div>{puzzle.columns.map(c => <div className="native-doku-heading" key={c.id}>{c.label}</div>)}{puzzle.rows.map((r, ri) => <div className="native-doku-row" key={r.id}><div className="native-doku-heading">{r.label}</div>{puzzle.columns.map((c, ci) => { const answer = state.answers[ri+"-"+ci]; const pokemon = answer && catalog.species.find(p => p.id === answer.speciesId); return <button key={c.id} className={"native-doku-cell"+(pokemon?" is-filled":"")} disabled={Boolean(answer)||state.status!=="IN_PROGRESS"} onClick={() => {setCell([ri,ci]);setQuery("");setNotice("");}}>{pokemon ? <><img src={pokemon.spriteUrl} alt=""/><strong>{pokemon.name}</strong></> : <><b>＋</b><small>Inserisci</small></>}</button>; })}</div>)}</div>
    {cell && state.status==="IN_PROGRESS" && <section className="native-game-panel"><strong>Cella {cell[0]+1} · {cell[1]+1}</strong><p>{puzzle.rows[cell[0]].label} + {puzzle.columns[cell[1]].label}</p><input value={query} onChange={e=>{setQuery(e.target.value);setForm("");}} placeholder="Cerca un Pokémon…"/>{query && <div className="native-suggestions">{results.map(p=><button key={p.id} onClick={()=>{setQuery(p.name);setForm("");}}><img src={p.spriteUrl} alt=""/>{p.name}</button>)}</div>}{chosen && <div className="native-form-row"><select value={form} onChange={e=>setForm(e.target.value)}><option value="">Forma base</option>{[...chosen.forms,...chosen.megaForms].map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select><button className="pokemon-favourite-primary" onClick={()=>confirm(chosen)}>Conferma</button></div>}<button className="pokemon-favourite-secondary" onClick={()=>setCell(null)}>Annulla</button></section>}
    <div className="native-game-status" aria-live="polite">{notice || (state.status==="WON" ? "Griglia completata · "+score+" EXP" : state.status==="LOST" ? "Tentativi esauriti · 0 EXP" : "Una risposta errata consuma un tentativo.")}</div><div className="native-game-meta"><span>{Object.keys(state.answers).length}/9 celle</span><span>{state.mistakes} errori</span><span>{date}</span></div>
  </main>;
}

function Connections({ catalog, date }: { catalog: PokemonCatalog; date: string }) {
  const [playMode,setPlayMode]=useState<"DAILY"|"TRAINING">("DAILY");
  const [archiveDate,setArchiveDate]=useState(date);
  const [trainingSeed,setTrainingSeed]=useState("training-1");
  const puzzle = useMemo(() => generateConnectionsPuzzle(catalog,archiveDate,playMode==="TRAINING"?trainingSeed:undefined),[catalog,archiveDate,playMode,trainingSeed]);
  const [state,setState]=useState<ConnectionsState>(()=>createConnectionsState());
  const [selected,setSelected]=useState<number[]>([]);
  const [notice,setNotice]=useState("");
  const [popularity,setPopularity]=useState<Record<number,number>>({});
  const [popularitySnapshotSize,setPopularitySnapshotSize]=useState(0);
  const [popularityLoaded,setPopularityLoaded]=useState(false);
  const [hydrated,setHydrated]=useState(false);
  const recorded=useRef(false);
  useEffect(()=>{
    let alive=true;recorded.current=false;setHydrated(false);setSelected([]);setNotice("");setState(createConnectionsState());
    if(playMode==="TRAINING"){setHydrated(true);return()=>{alive=false;};}
    getPokemonDailyProgressAction("CONNECTIONS",archiveDate).then(r=>{
      if(!alive)return;
      if(r.ok&&r.state&&typeof r.state==="object"&&"solvedGroupIds" in r.state)setState(r.state as ConnectionsState);
      setHydrated(true);
    });
    return()=>{alive=false;};
  },[playMode,archiveDate,trainingSeed]);
  useEffect(()=>{if(hydrated&&playMode==="DAILY"&&archiveDate===date)void savePokemonDailyProgressAction("CONNECTIONS",date,state as unknown as Record<string,unknown>);},[hydrated,playMode,archiveDate,date,state]);
  useEffect(()=>{
    if(!hydrated||playMode!=="DAILY"||archiveDate!==date||recorded.current||state.status==="IN_PROGRESS")return;
    recorded.current=true;const won=state.status==="WON";
    void recordPokemonDailyResultAction("CONNECTIONS",won?scoreConnectionsCompletion(state):0,true,{groups:state.solvedGroupIds.length,won,mistakes:state.mistakes,hintsUsed:state.hintsUsed,solvedGroupIds:state.solvedGroupIds});
  },[hydrated,playMode,archiveDate,date,state]);
  const solved=new Set(state.solvedGroupIds);
  const removed=new Set(puzzle.groups.filter(g=>solved.has(g.id)).flatMap(g=>g.speciesIds));
  function submit(){const result=submitConnectionsGuess(puzzle,state,selected);setState(result.state);setSelected([]);setNotice(result.correct?"Gruppo trovato: "+result.solvedGroup?.label:"Combinazione non corretta.");}
  function hint(){const result=getConnectionsHint(puzzle,state,archiveDate+"-"+trainingSeed);setState(result.state);setNotice(result.speciesId?"Suggerimento: "+catalog.species.find(p=>p.id===result.speciesId)?.name+" appartiene a un gruppo non ancora risolto.":"Nessun suggerimento disponibile.");}
  const archiveDates=getConnectionsArchiveDates(date);
  const historical=playMode==="DAILY"&&archiveDate!==date;
  function startTraining(){setPlayMode("TRAINING");setTrainingSeed(Date.now().toString());}
  function newTraining(){setTrainingSeed(Date.now().toString());}
  return <main className="pokemon-page native-game-page">
    <header className="pokemon-favourite-heading"><div><span className="pokemon-page-eyebrow">RENQD × POKÉMON · DAILY PUZZLE</span><h1>PokéConnections</h1><p>Individua quattro gruppi da quattro Pokémon collegati da un elemento comune.</p></div><div className="native-game-counter"><strong>{8-state.mistakes}</strong><span>errori disponibili</span></div></header>
    <div className="native-game-mode-switch"><button className={playMode==="DAILY"?"is-active":""} onClick={()=>{setPlayMode("DAILY");setArchiveDate(date);}}>Sfida quotidiana</button><button className={playMode==="TRAINING"?"is-active":""} onClick={startTraining}>Allenamento</button></div>
    {playMode==="DAILY"&&<nav className="native-connections-archive" aria-label="Archivio degli ultimi sette giorni">{archiveDates.map(day=><button key={day} className={archiveDate===day?"is-active":""} onClick={()=>setArchiveDate(day)}>{day===date?"Oggi":new Date(day+"T12:00:00").toLocaleDateString("it-IT",{weekday:"short",day:"2-digit",month:"2-digit"})}</button>)}</nav>}
    {playMode==="TRAINING"&&<div className="native-game-toolbar"><span>Puzzle casuali illimitati · nessun EXP o statistica ufficiale</span><button className="pokemon-favourite-secondary" onClick={newTraining}>Nuovo puzzle</button></div>}
    <div className="native-connections-grid">{puzzle.tiles.filter(id=>!removed.has(id)).map(id=>{const p=catalog.species.find(x=>x.id===id);if(!p)return null;const active=selected.includes(id);return <button key={id} className={"native-connection-tile"+(active?" is-selected":"")} onClick={()=>setSelected(v=>active?v.filter(x=>x!==id):v.length<4?[...v,id]:v)} disabled={state.status!=="IN_PROGRESS"}><img src={p.spriteUrl} alt=""/><strong>{p.name}</strong></button>;})}</div>
    <div className="native-game-toolbar"><span>{selected.length}/4 selezionati</span><button className="pokemon-favourite-primary" disabled={selected.length!==4||state.status!=="IN_PROGRESS"} onClick={submit}>Verifica</button><button className="pokemon-favourite-secondary" onClick={()=>setSelected([])}>Reset selezione</button><button className="pokemon-favourite-secondary" disabled={state.status!=="IN_PROGRESS"} onClick={hint}>Suggerimento</button></div>
    <div className="native-solved-groups">{puzzle.groups.filter(g=>solved.has(g.id)).map(g=><div key={g.id}><strong>{g.label}</strong><span>{g.speciesIds.map(id=>catalog.species.find(p=>p.id===id)?.name).join(" · ")}</span></div>)}</div>
    <div className="native-game-status" aria-live="polite">{notice||(state.status==="WON"?(playMode==="TRAINING"?"Puzzle completato! Allenamento senza EXP.":"Puzzle completato · "+scoreConnectionsCompletion(state)+" EXP"):state.status==="LOST"?"Hai raggiunto otto errori.":historical?"Archivio: le partite passate non assegnano EXP.":"I primi quattro errori non riducono l'EXP.")}</div>
    <div className="native-game-meta"><span>{state.solvedGroupIds.length}/4 gruppi</span><span>{state.mistakes} errori</span><span>{state.hintsUsed} suggerimenti</span><span>{archiveDate}</span></div>
  </main>;
}

const TEAMS = [
  {name:"Rosso",level:"Media",team:[{name:"Pikachu",hp:100,id:25},{name:"Charizard",hp:130,id:6}]},
  {name:"Camilla",level:"Alta",team:[{name:"Spiritomb",hp:120,id:442},{name:"Garchomp",hp:150,id:445}]},
  {name:"Rocco",level:"Alta",team:[{name:"Metagross",hp:145,id:376},{name:"Aggron",hp:140,id:306}]},
  {name:"Ash",level:"Altissima",team:[{name:"Pikachu",hp:125,id:25},{name:"Lucario",hp:145,id:448}]},
  {name:"Diantha",level:"Media",team:[{name:"Gardevoir",hp:125,id:282},{name:"Gourgeist",hp:120,id:711}]},
  {name:"Lucinda",level:"Media",team:[{name:"Piplup",hp:105,id:393},{name:"Torterra",hp:145,id:389}]},
  {name:"Camelia",level:"Facile",team:[{name:"Emolga",hp:95,id:587},{name:"Tynamo",hp:85,id:602}]},
  {name:"Serena",level:"Facile",team:[{name:"Delphox",hp:115,id:655},{name:"Sylveon",hp:120,id:700}]}
];
const MOVES=[["Fulmine",24],["Lanciafiamme",25],["Terremoto",25],["Palla Ombra",22]] as const;
function DailyRed({date}:{date:string}) {
  const trainer=TEAMS[Number(date.replaceAll("-",""))%TEAMS.length];
  const [hp,setHp]=useState(140),[index,setIndex]=useState(0),[enemyHp,setEnemyHp]=useState(trainer.team[0].hp),[turn,setTurn]=useState(0),[log,setLog]=useState(["La battaglia ha inizio. Scegli una mossa."]),[ended,setEnded]=useState(false);
  const [hydrated,setHydrated]=useState(false),[attemptCount,setAttemptCount]=useState(0),[savingResult,setSavingResult]=useState(false),[attemptRecorded,setAttemptRecorded]=useState(false);
  const recorded=useRef(false);
  useEffect(()=>{let alive=true;Promise.all([getPokemonDailyProgressAction("DAILY_RED",date),getPokemonDailyRedAttemptCountAction(date)]).then(([progress,attempts])=>{if(!alive)return;if(progress.ok&&progress.state&&typeof progress.state==="object"){const s=progress.state as Record<string,unknown>;if(typeof s.hp==="number")setHp(s.hp);if(typeof s.index==="number")setIndex(s.index);if(typeof s.enemyHp==="number")setEnemyHp(s.enemyHp);if(typeof s.turn==="number")setTurn(s.turn);if(Array.isArray(s.log))setLog(s.log.filter((v):v is string=>typeof v==="string"));if(typeof s.ended==="boolean")setEnded(s.ended);if(typeof s.attemptRecorded==="boolean")setAttemptRecorded(s.attemptRecorded);}if(attempts.ok)setAttemptCount(attempts.count);setHydrated(true);});return()=>{alive=false;};},[date]);
  useEffect(()=>{if(hydrated)void savePokemonDailyProgressAction("DAILY_RED",date,{hp,index,enemyHp,turn,log,ended,attemptRecorded});},[hydrated,date,hp,index,enemyHp,turn,log,ended]);
  useEffect(()=>{if(!hydrated||!ended||attemptRecorded||recorded.current)return;recorded.current=true;setSavingResult(true);void recordPokemonDailyRedAttemptAction(trainer.name,hp>0?"win":"loss",turn,hp>0?1:0,hp>0?[]:["Pikachu"],{result:hp>0?"win":"loss",turns:turn,playerHp:hp,opponent:trainer.name}).then(r=>{setSavingResult(false);if(r.ok){setAttemptRecorded(true);if(r.data&&typeof r.data.total_attempts==="number")setAttemptCount(r.data.total_attempts);}else{recorded.current=false;}});},[hydrated,ended,hp,turn,trainer.name,attemptRecorded]);
  const enemy=trainer.team[index];
  function attack(move:string,power:number){if(ended)return;const next=Math.max(0,enemyHp-power),lines=["Pikachu usa "+move+": "+power+" danni."];let nextIndex=index;let nextEnemyHp=next;if(next===0){lines.push(enemy.name+" è esausto.");if(index+1===trainer.team.length){lines.push("Vittoria!");setEnded(true);}else{nextIndex=index+1;nextEnemyHp=trainer.team[nextIndex].hp;lines.push("Entra "+trainer.team[nextIndex].name+".");}}else{const counter=10+((turn*7+index*3)%17);setHp(v=>Math.max(0,v-counter));lines.push(enemy.name+" contrattacca: "+counter+" danni.");if(hp-counter<=0){lines.push("La tua squadra è esausta.");setEnded(true);}}setIndex(nextIndex);setEnemyHp(nextEnemyHp);setTurn(v=>v+1);setLog(v=>[...lines,...v].slice(0,8));}
  function reset(){if(attemptCount>=3||savingResult)return;recorded.current=false;setAttemptRecorded(false);setHp(140);setIndex(0);setEnemyHp(trainer.team[0].hp);setTurn(0);setLog(["Nuovo incontro di allenamento."]);setEnded(false);}
  return <main className="pokemon-page native-game-page"><header className="pokemon-favourite-heading"><div><span className="pokemon-page-eyebrow">RENQD × POKÉMON · DAILY BATTLE</span><h1>Daily Red</h1><p>Affronta l'allenatore quotidiano in una battaglia Pokémon.</p></div><div className="native-game-counter"><strong>{trainer.level}</strong><span>difficoltà · {trainer.name}</span></div></header>
    <section className="native-battle-arena"><div className="native-battle-trainer"><span>ALLENATORE</span><strong>{trainer.name}</strong><small>{trainer.team.length} Pokémon</small></div><div className="native-battle-fighters"><div className="native-battle-fighter"><img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png" alt="Pikachu"/><strong>Pikachu</strong><div className="native-hp"><i style={{width:(hp/140*100)+"%"}}/></div><small>{hp}/140 PS</small></div><b className="native-battle-vs">VS</b><div className="native-battle-fighter"><img src={"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/"+enemy.id+".png"} alt={enemy.name}/><strong>{enemy.name}</strong><div className="native-hp"><i style={{width:(enemyHp/enemy.hp*100)+"%"}}/></div><small>{enemyHp}/{enemy.hp} PS</small></div></div></section>
    <section className="native-game-panel"><strong>Scegli una mossa</strong><div className="native-battle-moves">{MOVES.map(([move,power])=><button className="pokemon-favourite-secondary" key={move} disabled={ended||hp<=0} onClick={()=>attack(move,power)}>{move}<small>Potenza {power}</small></button>)}</div><div className="native-battle-log" aria-live="polite">{log.map((line,i)=><p key={i}>{line}</p>)}</div>{ended&&<div className="native-game-status">{hp>0?"Vittoria!":"Sconfitta."} · Incontro dimostrativo locale.</div>}<button className="pokemon-favourite-secondary" onClick={reset} disabled={!ended||attemptCount>=3||savingResult}>{savingResult?"Salvataggio…":attemptCount>=3?"Tentativi esauriti":"Nuovo tentativo ("+(3-attemptCount)+" rimasti)"}</button></section><div className="native-game-meta"><span>Sessione dimostrativa</span><span>{date}</span></div>
  </main>;
}
