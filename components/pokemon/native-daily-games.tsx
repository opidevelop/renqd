"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { getPokemonDailyProgressAction, savePokemonDailyProgressAction, recordPokemonDailyResultAction } from "@/app/(platform)/pokemon/daily-actions";
import { startDailyRedBattleAction, playDailyRedTurnAction } from "@/app/(platform)/pokemon/daily-red-actions";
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
  const [hintedSpeciesId,setHintedSpeciesId]=useState<number|null>(null);
  const [notice,setNotice]=useState("");
  const [startedAt,setStartedAt]=useState(()=>Date.now());
  const [hydrated,setHydrated]=useState(false);
  const recorded=useRef(false);
  // Reset the local round whenever the selected daily/archive/training puzzle changes.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(()=>{
    let alive=true;recorded.current=false;setHydrated(false);setSelected([]);setHintedSpeciesId(null);setNotice("");setStartedAt(Date.now());setState(createConnectionsState());
    if(playMode==="TRAINING"){setHydrated(true);return()=>{alive=false;};}
    getPokemonDailyProgressAction("CONNECTIONS",archiveDate).then(r=>{
      if(!alive)return;
      if(r.ok&&r.state&&typeof r.state==="object"&&"solvedGroupIds" in r.state){setState(r.state as ConnectionsState);const savedStartedAt=(r.state as Record<string,unknown>).startedAt;if(typeof savedStartedAt==="number")setStartedAt(savedStartedAt);}
      setHydrated(true);
    });
    return()=>{alive=false;};
  },[playMode,archiveDate,trainingSeed]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(()=>{if(hydrated&&playMode==="DAILY"&&archiveDate===date)void savePokemonDailyProgressAction("CONNECTIONS",date,{...(state as unknown as Record<string,unknown>),startedAt});},[hydrated,playMode,archiveDate,date,state,startedAt]);
  useEffect(()=>{
    if(!hydrated||playMode!=="DAILY"||archiveDate!==date||recorded.current||state.status==="IN_PROGRESS")return;
    recorded.current=true;const won=state.status==="WON";
    void recordPokemonDailyResultAction("CONNECTIONS",won?scoreConnectionsCompletion(state):0,true,{groups:state.solvedGroupIds.length,won,mistakes:state.mistakes,hintsUsed:state.hintsUsed,solvedGroupIds:state.solvedGroupIds,durationSeconds:Math.max(0,Math.floor((Date.now()-startedAt)/1000))});
  },[hydrated,playMode,archiveDate,date,state,startedAt]);
  const solved=new Set(state.solvedGroupIds);
  const removed=new Set(puzzle.groups.filter(g=>solved.has(g.id)).flatMap(g=>g.speciesIds));
  function submit(){const result=submitConnectionsGuess(puzzle,state,selected);setState(result.state);setSelected([]);setHintedSpeciesId(null);setNotice(result.correct?"Gruppo trovato: "+result.solvedGroup?.label:"Combinazione non corretta.");}
  function hint(){const result=getConnectionsHint(puzzle,state,archiveDate+"-"+trainingSeed);setState(result.state);setHintedSpeciesId(result.speciesId??null);setNotice(result.speciesId?"Suggerimento: "+catalog.species.find(p=>p.id===result.speciesId)?.name+" appartiene a un gruppo non ancora risolto.":"Nessun suggerimento disponibile.");}
  const archiveDates=getConnectionsArchiveDates(date);
  const historical=playMode==="DAILY"&&archiveDate!==date;
  function startTraining(){setPlayMode("TRAINING");setTrainingSeed(Date.now().toString());}
  function newTraining(){setTrainingSeed(Date.now().toString());}
  return <main className="pokemon-page native-game-page">
    <header className="pokemon-favourite-heading"><div><span className="pokemon-page-eyebrow">RENQD × POKÉMON · DAILY PUZZLE</span><h1>PokéConnections</h1><p>Individua quattro gruppi da quattro Pokémon collegati da un elemento comune.</p></div><div className="native-game-counter"><strong>{8-state.mistakes}</strong><span>errori disponibili</span></div></header>
    <div className="native-game-mode-switch"><button className={playMode==="DAILY"?"is-active":""} onClick={()=>{setPlayMode("DAILY");setArchiveDate(date);}}>Sfida quotidiana</button><button className={playMode==="TRAINING"?"is-active":""} onClick={startTraining}>Allenamento</button></div>
    {playMode==="DAILY"&&<nav className="native-connections-archive" aria-label="Archivio degli ultimi sette giorni">{archiveDates.map(day=><button key={day} className={archiveDate===day?"is-active":""} onClick={()=>setArchiveDate(day)}>{day===date?"Oggi":new Date(day+"T12:00:00").toLocaleDateString("it-IT",{weekday:"short",day:"2-digit",month:"2-digit"})}</button>)}</nav>}
    {playMode==="TRAINING"&&<div className="native-game-toolbar"><span>Puzzle casuali illimitati · nessun EXP o statistica ufficiale</span><button className="pokemon-favourite-secondary" onClick={newTraining}>Nuovo puzzle</button></div>}
    <div className="native-connections-grid">{puzzle.tiles.filter(id=>!removed.has(id)).map(id=>{const p=catalog.species.find(x=>x.id===id);if(!p)return null;const active=selected.includes(id);return <button key={id} className={"native-connection-tile"+(active?" is-selected":"")+(hintedSpeciesId===id?" is-hinted":"")} onClick={()=>setSelected(v=>active?v.filter(x=>x!==id):v.length<4?[...v,id]:v)} disabled={state.status!=="IN_PROGRESS"}><img src={p.spriteUrl} alt=""/><strong>{p.name}</strong></button>;})}</div>
    <div className="native-game-toolbar"><span>{selected.length}/4 selezionati</span><button className="pokemon-favourite-primary" disabled={selected.length!==4||state.status!=="IN_PROGRESS"} onClick={submit}>Verifica</button><button className="pokemon-favourite-secondary" onClick={()=>setSelected([])}>Reset selezione</button><button className="pokemon-favourite-secondary" disabled={state.status!=="IN_PROGRESS"} onClick={hint}>Suggerimento</button></div>
    <div className="native-solved-groups">{puzzle.groups.filter(g=>solved.has(g.id)).map(g=><div key={g.id}><strong>{g.label}</strong><span>{g.speciesIds.map(id=>catalog.species.find(p=>p.id===id)?.name).join(" · ")}</span></div>)}</div>
    <div className="native-game-status" aria-live="polite">{notice||(state.status==="WON"?(playMode==="TRAINING"?"Puzzle completato! Allenamento senza EXP.":"Puzzle completato · "+scoreConnectionsCompletion(state)+" EXP"):state.status==="LOST"?"Hai raggiunto otto errori.":historical?"Archivio: le partite passate non assegnano EXP.":"I primi quattro errori non riducono l'EXP.")}</div>
    <div className="native-game-meta"><span>{state.solvedGroupIds.length}/4 gruppi</span><span>{state.mistakes} errori</span><span>{state.hintsUsed} suggerimenti</span><span>{archiveDate}</span></div>
  </main>;
}

type BattlePokemonView={name:string;id:number;hp:number;maxHp:number;status:string;fainted:boolean;active:boolean};
type BattleView={
  trainer:{id:string;spriteKey:string;name:string;difficulty:string};turn:number;ended:boolean;winner:string|null;requestState:string;
  moves:Array<{index:number;id:string;name:string;type:string;category:string;power:number;pp:number;disabled:boolean}>;canTerastallize:boolean;
  playerTeam:BattlePokemonView[];opponentTeam:BattlePokemonView[];log:string[];survivors:number;opponentSurvivors:number;
};
function formatBattleLine(line:string){
  const parts=line.split("|").filter(Boolean);
  if(!parts.length)return line;
  const [type,...args]=parts;
  if(type==="turn")return "Turno "+args[0];
  if(type==="move")return (args[0]??"Pokémon")+" usa "+(args[1]??"una mossa");
  if(type==="switch"||type==="drag")return "Entra in campo "+(args[1]??args[0]??"un Pokémon");
  if(type==="faint")return (args[0]??"Pokémon")+" è esausto";
  if(type==="-damage")return (args[0]??"Pokémon")+" subisce danni";
  if(type==="-heal")return (args[0]??"Pokémon")+" recupera PS";
  if(type==="win")return (args[0]??"Vittoria");
  if(type==="tie")return "Pareggio";
  if(type==="cant")return (args[0]??"Pokémon")+" non può agire";
  return args.length?args.join(" · "):line;
}
type DailyRedOpponent = { id: string; spriteKey: string; name: string; difficulty: string };

function DailyRed({ date }: { date: string }) {
  const [token, setToken] = useState("");
  const [view, setView] = useState<BattleView | null>(null);
  const [attemptCount, setAttemptCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [tera, setTera] = useState(false);
  const [opponents, setOpponents] = useState<DailyRedOpponent[]>([]);
  const [selectedTrainerId, setSelectedTrainerId] = useState("");
  const [choosingTrainer, setChoosingTrainer] = useState(false);
  const [startingNewAttempt, setStartingNewAttempt] = useState(false);

  function applyStartResponse(response: Awaited<ReturnType<typeof startDailyRedBattleAction>>) {
    if (response.ok && "chooseTrainer" in response && response.chooseTrainer) {
      const available = response.opponents as DailyRedOpponent[];
      setOpponents(available);
      setSelectedTrainerId((current) => current || available[0]?.id || "");
      setAttemptCount(response.attemptCount ?? 0);
      setChoosingTrainer(true);
      setView(null);
      return;
    }
    if (response.ok && "token" in response && response.token && response.view) {
      const nextView = response.view as BattleView;
      setToken(response.token);
      setView(nextView);
      setSelectedTrainerId(nextView.trainer.id);
      setAttemptCount(response.attemptCount ?? 0);
      setResult(("result" in response ? response.result : null) as Record<string, unknown> | null);
      setChoosingTrainer(false);
      setStartingNewAttempt(false);
      return;
    }
    setError("error" in response ? response.error ?? "Impossibile avviare la battaglia." : "Impossibile avviare la battaglia.");
  }

  useEffect(() => {
    let alive = true;
    startDailyRedBattleAction(date, false).then((response) => {
      if (!alive) return;
      applyStartResponse(response);
      setLoading(false);
    }).catch(() => {
      if (alive) {
        setError("Impossibile caricare la sfida. Riprova tra qualche istante.");
        setLoading(false);
      }
    });
    return () => { alive = false; };
  }, [date]);

  async function startSelectedTrainer() {
    if (!selectedTrainerId || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await startDailyRedBattleAction(date, startingNewAttempt, selectedTrainerId);
      applyStartResponse(response);
    } catch {
      setError("Non è stato possibile avviare la sfida con questo campione.");
    } finally {
      setBusy(false);
    }
  }

  async function openOpponentPicker() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await startDailyRedBattleAction(date, true);
      applyStartResponse(response);
      if (response.ok && "chooseTrainer" in response) setStartingNewAttempt(true);
    } catch {
      setError("Non è stato possibile caricare i campioni disponibili.");
    } finally {
      setBusy(false);
    }
  }

  async function choose(choice: { type: "move" | "switch"; index: number; terastallize?: boolean }) {
    if (!token || busy || !view || view.ended) return;
    setBusy(true);
    setError("");
    try {
      const response = await playDailyRedTurnAction(token, date, choice);
      if (response.ok && response.token && response.view) {
        setToken(response.token);
        setView(response.view as BattleView);
        setResult((response.result ?? null) as Record<string, unknown> | null);
        setTera(false);
        if (typeof response.attemptCount === "number") setAttemptCount(response.attemptCount);
      } else setError(response.error ?? "Mossa non completata.");
    } catch {
      setError("La mossa non è stata completata. Riprova.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className="pokemon-page native-game-page daily-red-page"><p className="daily-red-loading">Preparazione della sfida Pokémon…</p></main>;

  if (choosingTrainer || !view) {
    return <main className="pokemon-page native-game-page daily-red-page">
      <header className="pokemon-favourite-heading daily-red-heading">
        <div><span className="pokemon-page-eyebrow">RENQD × POKÉMON · DAILY BATTLE</span><h1>Daily Red</h1><p>Scegli il campione da affrontare. Ogni avversario ha una squadra e un livello di difficoltà distinti.</p></div>
        <div className="native-game-counter"><strong>{Math.max(0, 3 - attemptCount)}</strong><span>tentativi rimasti</span></div>
      </header>
      <section className="daily-red-select-panel">
        <div className="daily-red-section-heading"><div><span>LA SFIDA DI OGGI</span><h2>Scegli il tuo avversario</h2></div><small>{opponents.length} campioni disponibili</small></div>
        <div className="daily-red-opponent-grid">
          {opponents.map((opponent) => <button type="button" key={opponent.id} className={`daily-red-opponent-card${selectedTrainerId === opponent.id ? " is-selected" : ""}`} onClick={() => setSelectedTrainerId(opponent.id)} aria-pressed={selectedTrainerId === opponent.id}>
            <span className="daily-red-opponent-art"><img src={`https://play.pokemonshowdown.com/sprites/trainers/${opponent.spriteKey}.png`} alt="" onError={(event) => { event.currentTarget.style.opacity = "0"; }} /></span>
            <span className="daily-red-opponent-copy"><strong>{opponent.name}</strong><small>{opponent.difficulty}</small><span>{opponent.id === "red" ? "Il campione di Kanto" : opponent.id === "cynthia" ? "La campionessa di Sinnoh" : opponent.id === "steven" ? "Il campione di Hoenn" : opponent.id === "ash" ? "Il maestro Pokémon" : "Un campione della Lega"}</span></span>
            <span className="daily-red-opponent-check">{selectedTrainerId === opponent.id ? "✓" : ""}</span>
          </button>)}
        </div>
        {error && <p className="native-game-status" role="alert">{error}</p>}
        <div className="daily-red-select-footer"><span>{attemptCount}/3 tentativi utilizzati</span><button type="button" className="pokemon-favourite-primary" onClick={startSelectedTrainer} disabled={!selectedTrainerId || busy || attemptCount >= 3}>{busy ? "Preparazione…" : startingNewAttempt ? "Inizia un nuovo tentativo" : "Sfida questo campione"}</button></div>
      </section>
    </main>;
  }

  const activePlayer = view.playerTeam.find((pokemon) => pokemon.active);
  const activeOpponent = view.opponentTeam.find((pokemon) => pokemon.active);
  const isWin = view.winner === "Renqd";
  const trainerSprite = `https://play.pokemonshowdown.com/sprites/trainers/${view.trainer.spriteKey}.png`;

  return <main className="pokemon-page native-game-page daily-red-page">
    <header className="pokemon-favourite-heading daily-red-heading">
      <div><span className="pokemon-page-eyebrow">RENQD × POKÉMON · GEN 9 BATTLE</span><h1>Daily Red</h1><p>Una battaglia completa in singolo 6 contro 6, con mosse, cambi, PS e strategia reale.</p></div>
      <div className="native-game-counter"><strong>{Math.max(0, 3 - attemptCount)}</strong><span>tentativi rimasti</span></div>
    </header>

    <section className="native-battle-arena daily-red-console">
      <div className="daily-red-console-top"><span>DAILY RED</span><span>TRAINER BATTLE · {date}</span><span className="daily-red-led" /></div>
      <div className="native-battle-trainer daily-red-trainer-banner"><img src={trainerSprite} alt="" onError={(event) => { event.currentTarget.style.opacity = "0"; }} /><div><span>ALLENATORE AVVERSARIO</span><strong>{view.trainer.name}</strong><small>Difficoltà {view.trainer.difficulty} · Singolo 6v6</small></div><button type="button" onClick={openOpponentPicker} disabled={busy || attemptCount >= 3}>Cambia campione</button></div>
      <div className="daily-red-battle-screen">
        <div className="daily-red-screen-opponent"><div className="daily-red-screen-status"><strong>{activeOpponent?.name ?? view.trainer.name}</strong><span>Lv. 50</span><div className="native-hp"><i style={{ width: activeOpponent ? `${Math.max(0, activeOpponent.hp / activeOpponent.maxHp * 100)}%` : "0%" }} /></div><small>{activeOpponent ? `${activeOpponent.hp}/${activeOpponent.maxHp} PS` : ""}</small></div><img src={activeOpponent ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${activeOpponent.id}.png` : ""} alt={activeOpponent?.name ?? view.trainer.name} /></div>
        <div className="daily-red-screen-player"><img src={activePlayer ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/${activePlayer.id}.png` : ""} alt={activePlayer?.name ?? "La tua squadra"} /><div className="daily-red-screen-status"><strong>{activePlayer?.name ?? "La tua squadra"}</strong><span>Lv. 50</span><div className="native-hp"><i style={{ width: activePlayer ? `${Math.max(0, activePlayer.hp / activePlayer.maxHp * 100)}%` : "0%" }} /></div><small>{activePlayer ? `${activePlayer.hp}/${activePlayer.maxHp} PS` : ""}</small></div></div>
      </div>
      <div className="daily-red-console-bottom"><span>TURN {view.turn}</span><span>{view.survivors}/6 POKÉMON</span><span>{view.opponentSurvivors}/6 AVVERSARI</span></div>
    </section>

    <section className="native-battle-team daily-red-team-panel">
      <div><span>LA TUA SQUADRA</span>{view.playerTeam.map((pokemon) => <div key={pokemon.id} className={`native-battle-team-member${pokemon.active ? " is-active" : ""}${pokemon.fainted ? " is-fainted" : ""}`}><img src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemon.id}.png`} alt="" /><span>{pokemon.name}</span><small>{pokemon.fainted ? "KO" : `${pokemon.hp}/${pokemon.maxHp}`}</small></div>)}</div>
      <div><span>SQUADRA AVVERSARIA</span>{view.opponentTeam.map((pokemon, index) => <div key={`${pokemon.id}-${index}`} className={`native-battle-team-member${pokemon.active ? " is-active" : ""}${pokemon.fainted ? " is-fainted" : ""}`}><img src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemon.id}.png`} alt="" /><span>{pokemon.name}</span><small>{pokemon.fainted ? "KO" : `${pokemon.hp}/${pokemon.maxHp}`}</small></div>)}</div>
    </section>

    {!view.ended && <section className="native-game-panel daily-red-controls">
      <div className="daily-red-control-heading"><span>È IL TUO TURNO</span><strong>{view.requestState === "switch" ? "Scegli il Pokémon da mandare in campo" : "Quale mossa vuoi usare?"}</strong></div>
      {view.requestState === "move" && view.canTerastallize && <button type="button" className={`native-tera-toggle${tera ? " is-active" : ""}`} onClick={() => setTera((value) => !value)} disabled={busy}>{tera ? "Teracristallizzazione attiva" : "Attiva Teracristallizzazione"}</button>}
      {view.requestState === "move" && <div className="native-battle-moves daily-red-move-grid">{view.moves.map((move) => <button type="button" className={`daily-red-move-button type-${move.type.toLowerCase()}`} key={`${move.id}-${move.index}`} disabled={busy || move.disabled || move.pp <= 0} onClick={() => choose({ type: "move", index: move.index, terastallize: tera })}><span className="daily-red-move-type">{move.type}</span><strong>{move.name}</strong><small>{move.category} · Potenza {move.power || "—"}</small><em>PP {move.pp}</em></button>)}</div>}
      {(view.requestState === "switch" || view.requestState === "move") && <div className="daily-red-switch-grid">{view.playerTeam.map((pokemon, index) => !pokemon.fainted && !pokemon.active ? <button type="button" className="daily-red-switch-button" key={pokemon.id} disabled={busy} onClick={() => choose({ type: "switch", index })}><img src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemon.id}.png`} alt="" /><span><strong>{pokemon.name}</strong><small>{pokemon.hp}/{pokemon.maxHp} PS</small></span><b>Cambia</b></button> : null)}</div>}
      {busy && <p className="daily-red-turn-feedback">La battaglia continua…</p>}
    </section>}

    <section className="native-game-panel daily-red-journal"><strong>Diario della battaglia</strong><div className="native-battle-log" aria-live="polite">{view.log.slice(-10).reverse().map((line, index) => <p key={`${view.turn}-${index}`}>{formatBattleLine(line)}</p>)}</div></section>
    {view.ended && <div className="native-game-status daily-red-result">{isWin ? "Vittoria!" : "Sconfitta."} {result && result.is_official === true ? "Risultato ufficiale · " : "Tentativo di allenamento · "}{result && typeof result.awarded_xp === "number" ? `${result.awarded_xp} EXP assegnati` : ""}</div>}
    {error && <p className="native-game-status" role="alert">{error}</p>}
    {view.ended && <div className="native-game-toolbar daily-red-next-attempt"><span>{attemptCount}/3 tentativi conclusi</span><button type="button" className="pokemon-favourite-primary" onClick={openOpponentPicker} disabled={busy || attemptCount >= 3}>{attemptCount >= 3 ? "Tentativi esauriti" : "Scegli un altro campione"}</button></div>}
  </main>;
}
