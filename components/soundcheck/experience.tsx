"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, AudioLines, Check, ChevronRight, Crown, Headphones,
  LoaderCircle, Music2, Play, Plus, RefreshCw, Save, SkipForward, Sparkles,
  Trophy, Users, X,
} from "lucide-react";

type GameMode = "GUESS_THE_SONG" | "TOP_FAN";
type GameType = "SOLO" | "BATTLE_ROYALE" | "PARALLEL_PLAY";
type View = "HUB" | "SETUP" | "LOBBY" | "GAME" | "RESULT";
type Lobby = { id: string; mode: GameMode; gameType: GameType; createdAt: string; questionCount: number; participants: number; owner: string };
type Badge = { artistId: string; artistName: string; tier: string; score: number; matchesPlayed: number };
type Challenge = { id: string; name: string; mode: GameMode; config: Record<string, unknown> };
type Choice = { id: string; title: string; artist: string };
type Question = {
  id: string; title: string; artistName: string; artistId: string; artworkUrl?: string;
  previewUrl: string; previewStart: "BEGINNING" | "RANDOM"; previewLimitSeconds: number;
  timerSeconds: number; difficulty: string; choices: Choice[];
};
type GameState = {
  session: { id: string; ownerId: string; mode: GameMode; gameType: GameType; status: string; currentQuestion: number; totalQuestions: number; config: Record<string, unknown> };
  participant: { userId: string; score: number; correct: number; wrong: number; skipped: number; combo: number; bestCombo: number; answered: boolean; status: string; normalizedScore: number; tier: string };
  question: Question | null;
  secondsRemaining: number;
  participants: Array<{ userId: string; displayName: string; username?: string; score: number; correct: number; wrong: number; skipped: number; combo: number; bestCombo: number; status: string }>;
};
type Reveal = { correct: boolean; points: number; correctChoiceId: string; reveal: Question; status: string; selectedChoiceId?: string };

const CATEGORIES = ["Italian Hits", "International Hits", "Eurovision", "Sanremo", "Disney", "TikTok", "Summer Hits"];
const GENRES = ["Pop", "Dance", "Rock", "Hip-Hop/Rap", "R&B", "Indie", "Soundtrack", "Latin", "K-Pop", "Classical"];
const LANGUAGES = ["Italiano", "Inglese", "Spagnolo", "Francese", "Tedesco", "Portoghese", "Giapponese", "Coreano"];
const DEFAULT_CONFIG: Record<string, unknown> = {
  categories: ["Italian Hits", "International Hits"], genres: [], languages: ["Italiano", "Inglese"],
  artist: "", playlist: "", customCategory: "", artists: [], difficulty: "Medium",
  questionCount: 10, timerEnabled: true, timerSeconds: 20, previewStart: "BEGINNING",
  wrongPenalty: true, skipPenalty: true, speedBonus: true, comboMultipliers: true, includeFeaturing: true,
};

async function requestApi(method: "GET" | "POST", params: Record<string, unknown>) {
  const response = method === "GET"
    ? await fetch("/api/soundcheck?" + new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), { cache: "no-store" })
    : await fetch("/api/soundcheck", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(params) });
  const result = await response.json() as { ok?: boolean; data?: unknown; error?: string };
  if (!response.ok || result.ok === false) throw new Error(result.error ?? "Operazione non riuscita.");
  return result.data;
}

function toggleValue(current: unknown, value: string) {
  const values = Array.isArray(current) ? current as string[] : [];
  return values.includes(value) ? values.filter(item => item !== value) : [...values, value];
}
function formatScore(value: number) {
  return Number(value ?? 0).toLocaleString("it-IT", { maximumFractionDigits: 2 });
}
function badgeLabel(tier: string) {
  return ({ TOP_0_01: "Top 0,01%", TOP_0_1: "Top 0,1%", TOP_1: "Top 1%", TOP_5: "Top 5%", TOP_10: "Top 10%", TOP_25: "Top 25%", TOP_50: "Top 50%", RISING: "In crescita" } as Record<string, string>)[tier] ?? tier;
}
function gameTypeLabel(type: GameType) {
  return type === "SOLO" ? "In solitaria" : type === "BATTLE_ROYALE" ? "Battle Royale" : "Parallel Play";
}

export function SoundcheckExperience({
  initialLobbies, initialBadges, initialChallenges, currentUserId, username,
}: {
  initialLobbies: Lobby[]; initialBadges: Badge[]; initialChallenges: Challenge[];
  currentUserId: string; username: string;
}) {
  const [view, setView] = useState<View>("HUB");
  const [mode, setMode] = useState<GameMode>("GUESS_THE_SONG");
  const [gameType, setGameType] = useState<GameType>("SOLO");
  const [config, setConfig] = useState<Record<string, unknown>>(DEFAULT_CONFIG);
  const [lobbies, setLobbies] = useState(initialLobbies);
  const [badges, setBadges] = useState(initialBadges);
  const [challenges, setChallenges] = useState(initialChallenges);
  const [sessionId, setSessionId] = useState("");
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [challengeName, setChallengeName] = useState("");
  const [artistQuery, setArtistQuery] = useState("");
  const [artistSuggestions, setArtistSuggestions] = useState<Array<{id:string;name:string;genre:string}>>([]);
  const [artistSearchBusy, setArtistSearchBusy] = useState(false);
  const [canPlayAudio, setCanPlayAudio] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const playStartRef = useRef(0);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionKey = gameState?.question?.id ?? "";
  const questionPreviewUrl = gameState?.question?.previewUrl;
  const questionPreviewStart = gameState?.question?.previewStart;
  const questionPreviewLimitSeconds = gameState?.question?.previewLimitSeconds ?? 30;

  const setField = (key: string, value: unknown) => setConfig(current => ({ ...current, [key]: value }));
  const loadLobbies = useCallback(async () => {
    try { setLobbies((await requestApi("GET", { action: "lobbies" }) as Lobby[]) ?? []); } catch { /* Keep the last known lobby list. */ }
  }, []);
  const loadBadges = useCallback(async () => {
    try { setBadges((await requestApi("GET", { action: "badges" }) as Badge[]) ?? []); } catch { /* Keep the last known collection. */ }
  }, []);
  const loadChallenges = useCallback(async () => {
    try { setChallenges((await requestApi("GET", { action: "challenges" }) as Challenge[]) ?? []); } catch { /* Keep the last known challenges. */ }
  }, []);

  const loadState = useCallback(async (id = sessionId) => {
    if (!id) return null;
    const state = await requestApi("GET", { action: "state", id }) as GameState;
    setMode(state.session.mode); setGameType(state.session.gameType);
    setGameState(state);
    if (state.session.status === "LOBBY") setView("LOBBY");
    else if (state.session.status === "ACTIVE") setView("GAME");
    else if (state.session.status === "COMPLETED" || state.participant.status === "COMPLETED") { setView("RESULT"); void loadBadges(); }
    else if (state.session.status === "CANCELLED") { setView("HUB"); setMessage("La sfida è stata annullata."); setSessionId(""); }
    return state;
  }, [sessionId, loadBadges]);

  useEffect(() => {
    if (view !== "HUB") return;
    let active = true;
    const initial = window.setTimeout(() => { if (active) void loadLobbies(); }, 0);
    const interval = window.setInterval(() => { if (active) void loadLobbies(); }, 7000);
    return () => { active = false; window.clearTimeout(initial); window.clearInterval(interval); };
  }, [view, loadLobbies]);

  useEffect(() => {
    if (view !== "SETUP" || mode !== "TOP_FAN" || artistQuery.trim().length < 2) return;
    let active = true;
    const timeout = window.setTimeout(async () => {
      try {
        const result = await requestApi("GET", { action: "artistSearch", q: artistQuery.trim() }) as Array<{id:string;name:string;genre:string}>;
        if (active) setArtistSuggestions(result ?? []);
      } catch { if (active) setArtistSuggestions([]); }
      finally { if (active) setArtistSearchBusy(false); }
    }, 280);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [view, mode, artistQuery]);

  useEffect(() => {
    if (!sessionId || (view !== "LOBBY" && view !== "GAME")) return;
    const leaveOnPageHide = () => {
      const body = JSON.stringify({ action: "leave", sessionId });
      void fetch("/api/soundcheck", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
    };
    window.addEventListener("pagehide", leaveOnPageHide);
    return () => window.removeEventListener("pagehide", leaveOnPageHide);
  }, [sessionId, view]);

  useEffect(() => {
    if (view !== "LOBBY" && view !== "GAME") return;
    let active = true;
    const poll = async () => {
      if (!active || reveal) return;
      try { await loadState(); } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Impossibile aggiornare la partita.");
      }
    };
    void poll();
    const interval = window.setInterval(() => { void poll(); }, view === "LOBBY" ? 1800 : 1100);
    return () => { active = false; window.clearInterval(interval); };
  }, [view, loadState, reveal]);

  useEffect(() => {
    if (!questionKey || reveal || view !== "GAME") return;
    const audio = audioRef.current;
    if (!questionPreviewUrl || !audio) return;
    setCanPlayAudio(false);
    setAudioPlaying(false);
    playStartRef.current = 0;
    let stopAt = Number.POSITIVE_INFINITY;
    const onTimeUpdate = () => {
      if (audio.currentTime >= stopAt) {
        audio.pause();
        try { audio.currentTime = stopAt; } catch { /* The browser may not expose an exact seek point. */ }
        setAudioPlaying(false);
      }
    };
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.src = questionPreviewUrl;
    audio.load();
    const onMetadata = () => {
      const duration = Number.isFinite(audio.duration) ? audio.duration : 30;
      const randomStart = questionPreviewStart === "RANDOM" && audio.seekable.length > 0
        ? Math.random() * Math.min(12, Math.max(0, duration - 3))
        : 0;
      try { audio.currentTime = randomStart; playStartRef.current = randomStart; }
      catch { playStartRef.current = 0; }
      stopAt = Math.min(duration, randomStart + Math.min(30, Math.max(1, questionPreviewLimitSeconds)));
      void audio.play().then(() => { setAudioPlaying(true); setCanPlayAudio(false); }).catch(() => setCanPlayAudio(true));
    };
    audio.addEventListener("loadedmetadata", onMetadata, { once: true });
    return () => { audio.removeEventListener("loadedmetadata", onMetadata); audio.removeEventListener("timeupdate", onTimeUpdate); audio.pause(); };
  }, [questionKey, questionPreviewUrl, questionPreviewStart, questionPreviewLimitSeconds, reveal, view]);

  useEffect(() => () => { if (revealTimer.current) clearTimeout(revealTimer.current); }, []);

  const openSetup = (nextMode: GameMode) => {
    setMode(nextMode); setGameType("SOLO"); setArtistSearchBusy(false); setArtistSuggestions([]); setConfig({ ...DEFAULT_CONFIG, categories: [...(DEFAULT_CONFIG.categories as string[])], languages: [...(DEFAULT_CONFIG.languages as string[])] });
    setError(""); setMessage(""); setView("SETUP");
  };

  const createGame = async () => {
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await requestApi("POST", { action: "create", mode, gameType, config }) as { sessionId: string; status: string };
      setSessionId(result.sessionId);
      setReveal(null);
      await loadState(result.sessionId);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Non è stato possibile creare la partita."); }
    finally { setBusy(false); }
  };

  const saveChallenge = async () => {
    if (challengeName.trim().length < 2) { setError("Dai un nome alla sfida personalizzata."); return; }
    setBusy(true); setError("");
    try {
      await requestApi("POST", { action: "saveChallenge", name: challengeName.trim(), mode, config });
      setMessage("Sfida salvata nella tua raccolta.");
      setChallengeName("");
      await loadChallenges();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Non è stato possibile salvare la sfida."); }
    finally { setBusy(false); }
  };

  const joinLobby = async (id: string) => {
    setBusy(true); setError("");
    try {
      await requestApi("POST", { action: "join", sessionId: id });
      setSessionId(id); setReveal(null); await loadState(id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Non è stato possibile entrare nella lobby."); }
    finally { setBusy(false); }
  };

  const startLobby = async () => {
    if (!sessionId) return;
    setBusy(true); setError("");
    try { await requestApi("POST", { action: "start", sessionId }); await loadState(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Non è stato possibile avviare la partita."); }
    finally { setBusy(false); }
  };

  const answer = async (choiceId: string) => {
    if (!sessionId || !gameState || gameState.participant.answered) return;
    setBusy(true); setError("");
    try {
      const result = await requestApi("POST", { action: "answer", sessionId, choiceId }) as Reveal;
      if (result.status === "ALREADY_ANSWERED") { await loadState(); return; }
      if (result.status === "TIME_EXPIRED") { await loadState(); return; }
      setReveal({ ...result, selectedChoiceId: choiceId });
      if (audioRef.current) { audioRef.current.pause(); setAudioPlaying(false); }
      revealTimer.current = setTimeout(async () => {
        setReveal(null);
        await loadState();
      }, 2400);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Risposta non registrata."); }
    finally { setBusy(false); }
  };

  const skip = async () => {
    if (!sessionId || !gameState || gameState.participant.answered) return;
    setBusy(true); setError("");
    try {
      const result = await requestApi("POST", { action: "skip", sessionId }) as Reveal;
      if (result.status === "TIME_EXPIRED") { await loadState(); return; }
      setReveal(result);
      if (audioRef.current) { audioRef.current.pause(); setAudioPlaying(false); }
      revealTimer.current = setTimeout(async () => { setReveal(null); await loadState(); }, 2400);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Non è stato possibile saltare il brano."); }
    finally { setBusy(false); }
  };

  const exitGame = async () => {
    if (!sessionId) { setView("HUB"); return; }
    if (revealTimer.current) clearTimeout(revealTimer.current);
    setBusy(true);
    try { await requestApi("POST", { action: "leave", sessionId }); }
    catch { /* Leaving the game should not trap the player in the screen. */ }
    if (audioRef.current) audioRef.current.pause();
    setSessionId(""); setGameState(null); setReveal(null); setView("HUB");
    await loadLobbies();
    setBusy(false);
  };

  const replay = async () => {
    const audio = audioRef.current;
    if (!audio || !gameState?.question) return;
    try {
      audio.currentTime = playStartRef.current;
      await audio.play(); setAudioPlaying(true); setCanPlayAudio(false);
    } catch { setCanPlayAudio(true); }
  };

  const sortedParticipants = useMemo(() => [...(gameState?.participants ?? [])].sort((a, b) => Number(b.score) - Number(a.score)), [gameState?.participants]);
  const configCategories = Array.isArray(config.categories) ? config.categories as string[] : [];
  const configGenres = Array.isArray(config.genres) ? config.genres as string[] : [];
  const configLanguages = Array.isArray(config.languages) ? config.languages as string[] : [];
  const selectedArtists = Array.isArray(config.artists) ? config.artists as string[] : [];

  return (
    <main className="soundcheck-page">
      <audio ref={audioRef} data-renqd-soundcheck preload="auto" onError={() => { setCanPlayAudio(true); setAudioPlaying(false); }} onTimeUpdate={event => {
        const audio = event.currentTarget;
        if (audio.currentTime - playStartRef.current >= 30) { audio.pause(); setAudioPlaying(false); }
      }} onEnded={() => setAudioPlaying(false)} />
      <header className="soundcheck-top">
        <Link href="/home" className="soundcheck-back"><ArrowLeft size={16}/> Renqd</Link>
        <div className="soundcheck-wordmark"><span className="soundcheck-wordmark-icon"><AudioLines size={17}/></span><span>SOUND<span>CHECK</span></span></div>
        <span className="soundcheck-user">@{username}</span>
      </header>

      {view === "HUB" && <>
        <section className="soundcheck-hero">
          <div className="soundcheck-hero-orb soundcheck-orb-one"/>
          <div className="soundcheck-hero-orb soundcheck-orb-two"/>
          <span className="soundcheck-eyebrow"><span className="soundcheck-live-dot"/> IL TUO NUOVO PALCO MUSICALE</span>
          <h1>La musica.<br/><em>La riconosci?</em></h1>
          <p>Ascolta, indovina, colleziona. Due esperienze, un solo sound.</p>
          <div className="soundcheck-hero-meta"><span><Headphones size={14}/> Anteprime musicali</span><span><Users size={14}/> Fino a 8 giocatori</span><span><Trophy size={14}/> Record e badge</span></div>
        </section>

        <section className="soundcheck-mode-grid">
          <button type="button" className="soundcheck-mode-card soundcheck-guess-card" onClick={() => openSetup("GUESS_THE_SONG")}>
            <span className="soundcheck-card-index">01 / GUESS THE SONG</span><span className="soundcheck-mode-art"><Music2 size={54}/><i/><b/></span>
            <strong>Guess the Song<span>Riconosci il brano.</span></strong>
            <small>Playlist, generi, artisti e categorie. Una sfida da vivere da solo o insieme.</small>
            <span className="soundcheck-card-cta">CONFIGURA LA PARTITA <ArrowRight size={16}/></span>
          </button>
          <button type="button" className="soundcheck-mode-card soundcheck-fan-card" onClick={() => openSetup("TOP_FAN")}>
            <span className="soundcheck-card-index">02 / TOP FAN</span><span className="soundcheck-mode-art"><Crown size={54}/><i/><b/></span>
            <strong>Top Fan<span>Quanto conosci davvero il tuo artista?</span></strong>
            <small>Esplora la discografia, affronta le versioni e conquista il badge per ogni artista.</small>
            <span className="soundcheck-card-cta">CONFIGURA LA PARTITA <ArrowRight size={16}/></span>
          </button>
        </section>

        <section className="soundcheck-lower-grid">
          <div className="soundcheck-panel">
            <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">GIOCA INSIEME</span><h2>Lobby pubbliche</h2></div><button type="button" onClick={() => void loadLobbies()} aria-label="Aggiorna lobby"><RefreshCw size={16}/></button></div>
            {lobbies.length ? <div className="soundcheck-lobby-list">{lobbies.map(lobby => <div className="soundcheck-lobby-row" key={lobby.id}><div><strong>{lobby.mode === "TOP_FAN" ? "Top Fan" : "Guess the Song"}</strong><span>{lobby.owner} · {gameTypeLabel(lobby.gameType)} · {lobby.questionCount} brani</span></div><span className="soundcheck-lobby-count">{lobby.participants}/8</span><button type="button" disabled={busy || lobby.participants >= 8} onClick={() => void joinLobby(lobby.id)}>ENTRA <ChevronRight size={14}/></button></div>)}</div> : <p className="soundcheck-empty">Nessuna lobby aperta al momento. Creane una e invita gli altri a giocare.</p>}
          </div>
          <div className="soundcheck-panel">
            <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">LA TUA COLLEZIONE</span><h2>Badge Top Fan</h2></div><Link href="/profile/soundcheck">VEDI TUTTI <ArrowRight size={13}/></Link></div>
            {badges.length ? <div className="soundcheck-badge-list">{badges.slice(0, 4).map(badge => <div className="soundcheck-badge-row" key={badge.artistId}><span className="soundcheck-badge-medal"><Crown size={17}/></span><div><strong>{badge.artistName}</strong><small>{badgeLabel(badge.tier)} · {formatScore(badge.score)}%</small></div></div>)}</div> : <p className="soundcheck-empty">Completa una partita Top Fan per iniziare la tua collezione di badge.</p>}
          </div>
        </section>

        {challenges.length > 0 && <section className="soundcheck-panel soundcheck-saved-panel"><div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">LE TUE CONFIGURAZIONI</span><h2>Sfide salvate</h2></div></div><div className="soundcheck-saved-list">{challenges.map(challenge => <button key={challenge.id} type="button" onClick={() => { setMode(challenge.mode); setConfig({ ...DEFAULT_CONFIG, ...challenge.config }); setView("SETUP"); }}><Save size={15}/><span><strong>{challenge.name}</strong><small>{challenge.mode === "TOP_FAN" ? "Top Fan" : "Guess the Song"}</small></span><ChevronRight size={15}/></button>)}</div></section>}
      </>}

      {view === "SETUP" && <>
        <section className="soundcheck-setup-heading"><button type="button" className="soundcheck-back-button" onClick={() => setView("HUB")}><ArrowLeft size={15}/> INDIETRO</button><span className="soundcheck-kicker">PREPARA LA TUA PARTITA</span><h1>{mode === "TOP_FAN" ? "Top Fan." : "Guess the Song."}</h1><p>{mode === "TOP_FAN" ? "Scegli gli artisti e mettiti alla prova sulla loro discografia." : "Componi la playlist della tua prossima sfida."}</p></section>
        <section className="soundcheck-setup-layout">
          <div className="soundcheck-setup-main">
            {mode === "GUESS_THE_SONG" ? <>
              <div className="soundcheck-panel">
                <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">01 · CATEGORIE</span><h2>Che musica ascoltiamo?</h2></div></div>
                <div className="soundcheck-chip-grid">{CATEGORIES.map(category => <button key={category} type="button" className={configCategories.includes(category) ? "is-selected" : ""} onClick={() => setField("categories", toggleValue(configCategories, category))}>{category}</button>)}</div>
                <label className="soundcheck-field"><span>CATEGORIA PERSONALIZZATA</span><input value={String(config.customCategory ?? "")} onChange={event => setField("customCategory", event.target.value)} placeholder="Es. colonne sonore anni 2000"/></label>
                <label className="soundcheck-field"><span>PLAYLIST PERSONALIZZATA</span><input value={String(config.playlist ?? "")} onChange={event => setField("playlist", event.target.value)} placeholder="Nome playlist o tema musicale"/></label>
              </div>
              <div className="soundcheck-panel">
                <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">02 · FILTRI</span><h2>Affina la selezione.</h2></div></div>
                <label className="soundcheck-field"><span>ARTISTA</span><input value={String(config.artist ?? "")} onChange={event => setField("artist", event.target.value)} placeholder="Es. Dua Lipa, Måneskin..."/></label>
                <div className="soundcheck-field"><span>GENERI</span><div className="soundcheck-chip-grid soundcheck-chip-grid-compact">{GENRES.map(genre => <button key={genre} type="button" className={configGenres.includes(genre) ? "is-selected" : ""} onClick={() => setField("genres", toggleValue(configGenres, genre))}>{genre}</button>)}</div></div>
                <div className="soundcheck-field"><span>LINGUE</span><div className="soundcheck-chip-grid soundcheck-chip-grid-compact">{LANGUAGES.map(language => <button key={language} type="button" className={configLanguages.includes(language) ? "is-selected" : ""} onClick={() => setField("languages", toggleValue(configLanguages, language))}>{language}</button>)}</div></div>
              </div>
            </> : <div className="soundcheck-panel">
              <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">01 · ARTISTI</span><h2>Chi è il tuo artista?</h2></div></div>
              <label className="soundcheck-field"><span>CERCA UN ARTISTA</span><input value={artistQuery} onChange={event => { setArtistQuery(event.target.value); setArtistSearchBusy(event.target.value.trim().length >= 2); if (event.target.value.trim().length < 2) setArtistSuggestions([]); }} placeholder="Cerca tra gli artisti disponibili..." autoComplete="off"/></label>
              <div className="soundcheck-artist-actions"><button type="button" onClick={async()=>{setArtistSearchBusy(true);try{const list=await requestApi("GET",{action:"popularArtists"}) as Array<{id:string;name:string;genre:string}>;setArtistSuggestions(list??[]);}catch{setError("Non riesco a caricare gli artisti popolari.");}finally{setArtistSearchBusy(false);}}}>ARTISTI POPOLARI</button><button type="button" onClick={async()=>{setArtistSearchBusy(true);try{const list=await requestApi("GET",{action:"popularArtists"}) as Array<{id:string;name:string;genre:string}>;if(list?.length){const chosen=list[Math.floor(Math.random()*list.length)];setField("artists",[...new Set([...selectedArtists,chosen.name])]);}}catch{setError("Non riesco a selezionare un artista casuale.");}finally{setArtistSearchBusy(false);}}}>SORPRENDIMI <Sparkles size={13}/></button></div>
              {artistSearchBusy && <p className="soundcheck-note"><LoaderCircle size={13} className="soundcheck-spin"/> Ricerca nel catalogo...</p>}
              {artistSuggestions.length>0 && <div className="soundcheck-artist-suggestions">{artistSuggestions.map(artist=><button type="button" key={artist.id} onClick={()=>{setField("artists",[...new Set([...selectedArtists,artist.name])]);setArtistQuery("");setArtistSuggestions([]);}}><span><strong>{artist.name}</strong><small>{artist.genre}</small></span><Plus size={15}/></button>)}</div>}
              {selectedArtists.length>0 && <div className="soundcheck-selected-artists">{selectedArtists.map(artist=><button type="button" key={artist} onClick={()=>setField("artists",selectedArtists.filter(item=>item!==artist))}>{artist}<X size={13}/></button>)}</div>}
              <label className="soundcheck-toggle"><span><strong>Includi featuring e collaborazioni</strong><small>Considera anche i brani in cui l’artista compare come ospite o co-interprete.</small></span><input type="checkbox" checked={config.includeFeaturing !== false} onChange={event => setField("includeFeaturing", event.target.checked)}/></label>
              <p className="soundcheck-note">Le domande vengono distribuite in modo equo tra gli artisti. Le versioni originali, live, remix e alternative vengono considerate brani distinti quando il catalogo le identifica separatamente.</p>
              <div className="soundcheck-fan-discovery"><Sparkles size={18}/><span><strong>Discografia disponibile</strong><small>La selezione usa il catalogo iTunes e MusicBrainz già integrato in Renqd.</small></span></div>
            </div>}

            <div className="soundcheck-panel">
              <div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">03 · DIFFICOLTÀ E DURATA</span><h2>Imposta il ritmo.</h2></div></div>
              <div className="soundcheck-option-row"><span>Difficoltà</span><div className="soundcheck-segmented">{(mode === "TOP_FAN" ? ["Easy", "Medium", "Hard", "Random"] : ["Easy", "Medium", "Hard"]).map(item => <button key={item} type="button" className={config.difficulty === item ? "is-selected" : ""} onClick={() => { setField("difficulty", item); if (mode === "GUESS_THE_SONG") { setField("timerEnabled", item !== "Easy"); setField("timerSeconds", item === "Hard" ? 12 : 20); } }}>{item}</button>)}</div></div>
              <label className="soundcheck-field soundcheck-number-field"><span>NUMERO DI DOMANDE <strong>{Number(config.questionCount ?? 10)}</strong></span><input type="range" min="5" max="50" step="1" value={Number(config.questionCount ?? 10)} onChange={event => setField("questionCount", Number(event.target.value))}/><small>Da 5 a 50 brani · predefinito 10</small></label>
              {mode === "GUESS_THE_SONG" ? <>
                <label className="soundcheck-toggle"><span><strong>Timer attivo</strong><small>Durata personalizzabile per ogni domanda</small></span><input type="checkbox" checked={config.timerEnabled !== false} onChange={event => setField("timerEnabled", event.target.checked)}/></label>
                {config.timerEnabled !== false && <label className="soundcheck-field soundcheck-number-field"><span>DURATA <strong>{Number(config.timerSeconds ?? 20)} secondi</strong></span><input type="range" min="5" max="60" step="1" value={Number(config.timerSeconds ?? 20)} onChange={event => setField("timerSeconds", Number(event.target.value))}/></label>}
              </> : <p className="soundcheck-note">Easy senza timer · Medium e Hard con timer fisso di 20 secondi. Random assegna una difficoltà a ogni brano e mantiene lo stesso timer per le difficoltà a tempo.</p>}
              <div className="soundcheck-option-row"><span>Inizio anteprima</span><div className="soundcheck-segmented"><button type="button" className={config.previewStart === "BEGINNING" ? "is-selected" : ""} onClick={() => setField("previewStart", "BEGINNING")}>Dall&apos;inizio</button><button type="button" className={config.previewStart === "RANDOM" ? "is-selected" : ""} onClick={() => setField("previewStart", "RANDOM")}>Casuale</button></div></div>
              <p className="soundcheck-note">Anteprima fino a 30 secondi, se disponibile. La partenza casuale usa il seek del player quando il file lo consente; altrimenti parte dall&apos;inizio.</p>
            </div>
          </div>

          <aside className="soundcheck-setup-aside">
            <div className="soundcheck-panel">
              <span className="soundcheck-kicker">04 · MODALITÀ DI GIOCO</span><h2>Come vuoi giocare?</h2>
              <div className="soundcheck-game-type-list">
                {(["SOLO", "BATTLE_ROYALE", "PARALLEL_PLAY"] as GameType[]).map(type => <button key={type} type="button" className={gameType === type ? "is-selected" : ""} onClick={() => setGameType(type)}><span className="soundcheck-radio-dot"/><span><strong>{gameTypeLabel(type)}</strong><small>{type === "SOLO" ? "La tua partita personale." : type === "BATTLE_ROYALE" ? "Una domanda condivisa. Il primo a indovinare conquista il punto." : "Stessa sfida, ritmo indipendente per ogni giocatore."}</small></span></button>)}
              </div>
              {gameType !== "SOLO" && <div className="soundcheck-fan-discovery"><Users size={18}/><span><strong>Lobby interna a Renqd</strong><small>Fino a 8 account approvati. La partita parte con almeno 2 giocatori.</small></span></div>}
            </div>
            <div className="soundcheck-panel">
              <span className="soundcheck-kicker">05 · PUNTEGGIO</span><h2>Regole bonus.</h2>
              <div className="soundcheck-toggle-list">
                {[
                  ["speedBonus", "Bonus velocità", "Fino a +0,50 in base al tempo residuo."],
                  ["comboMultipliers", "Moltiplicatori combo", "Da ×1,25 fino a ×2 per le serie corrette."],
                  ["wrongPenalty", "Penalità errore", "−0,25 per risposta sbagliata."],
                  ["skipPenalty", "Penalità skip", "−0,50 per brano saltato."],
                ].map(([key, title, description]) => <label className="soundcheck-toggle" key={key}><span><strong>{title}</strong><small>{description}</small></span><input type="checkbox" checked={config[key] !== false} onChange={event => setField(key, event.target.checked)}/></label>)}
              </div>
              <p className="soundcheck-note">Ogni risposta corretta vale 1 punto base. Gli errori e gli skip azzerano la combo. Le quattro regole bonus sono attivabili separatamente.</p>
            </div>
            <div className="soundcheck-panel soundcheck-save-panel">
              <span className="soundcheck-kicker">LA TUA CONFIGURAZIONE</span><label className="soundcheck-field"><span>NOME SFIDA</span><input value={challengeName} onChange={event => setChallengeName(event.target.value)} placeholder="Es. Pop anni 2000"/></label>
              <button type="button" className="soundcheck-secondary-button" onClick={() => void saveChallenge()} disabled={busy}><Save size={15}/> SALVA SFIDA</button>
              <button type="button" className="soundcheck-primary-button" onClick={() => void createGame()} disabled={busy}><span>{busy ? "PREPARAZIONE..." : gameType === "SOLO" ? "INIZIA A GIOCARE" : "CREA LA LOBBY"}</span>{busy ? <LoaderCircle size={17} className="soundcheck-spin"/> : <ArrowRight size={17}/>}</button>
            </div>
          </aside>
        </section>
      </>}

      {view === "LOBBY" && gameState && <>
        <section className="soundcheck-lobby-screen">
          <span className="soundcheck-kicker">SOUNDcheck · LOBBY</span><h1>La squadra<br/><em>si prepara.</em></h1>
          <p>{gameState.session.mode === "TOP_FAN" ? "Top Fan" : "Guess the Song"} · {gameTypeLabel(gameState.session.gameType)} · {gameState.session.totalQuestions} domande</p>
          <div className="soundcheck-panel soundcheck-lobby-panel"><div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">PARTECIPANTI</span><h2>{gameState.participants.length} / 8 giocatori</h2></div><span className="soundcheck-lobby-wait"><i/> IN ATTESA</span></div>
            <div className="soundcheck-player-list">{gameState.participants.map((player, index) => <div key={player.userId} className="soundcheck-player-row"><span className="soundcheck-player-number">0{index + 1}</span><strong>{player.displayName}</strong>{player.userId === currentUserId && <small>Tu</small>}{player.userId === gameState.session.ownerId && <Crown size={15}/>}</div>)}</div>
            <p className="soundcheck-note">La lobby è visibile agli account approvati di Renqd. La partita inizia quando ci sono almeno due giocatori.</p>
            {gameState.session.ownerId === currentUserId ? <button type="button" className="soundcheck-primary-button" disabled={busy || gameState.participants.length < 2} onClick={() => void startLobby()}><span>AVVIA LA PARTITA</span><Play size={17}/></button> : <div className="soundcheck-waiting-message"><LoaderCircle size={17} className="soundcheck-spin"/> In attesa che l&apos;organizzatore avvii la partita.</div>}
          </div>
          <button type="button" className="soundcheck-text-button" onClick={() => void exitGame()}><X size={15}/> ANNULLA E TORNA INDIETRO</button>
        </section>
      </>}

      {view === "GAME" && gameState && <>
        <section className="soundcheck-game-topline">
          <button type="button" className="soundcheck-back-button" onClick={() => void exitGame()}><X size={15}/> ESCI</button>
          <span>{gameState.session.mode === "TOP_FAN" ? "TOP FAN" : "GUESS THE SONG"} <i/> {gameTypeLabel(gameState.session.gameType).toUpperCase()}</span>
          <span className="soundcheck-game-score"><Trophy size={15}/> {formatScore(gameState.participant.score)}</span>
        </section>
        <section className="soundcheck-game-layout">
          <div className="soundcheck-question-area">
            <div className="soundcheck-question-meta"><span>DOMANDA {Math.min(gameState.session.currentQuestion + 1, gameState.session.totalQuestions)} / {gameState.session.totalQuestions}</span><span>{gameState.question?.difficulty ?? "—"}</span></div>
            <div className="soundcheck-progress"><i style={{ width: Math.min(100, (gameState.session.currentQuestion / gameState.session.totalQuestions) * 100) + "%" }}/></div>
            <div className="soundcheck-question-card">
              <div className="soundcheck-question-art">
                {reveal?.reveal.artworkUrl ? <img src={reveal.reveal.artworkUrl} alt="Copertina del brano"/> : <div className="soundcheck-art-placeholder"><AudioLines size={48}/></div>}
                {!reveal && <div className="soundcheck-art-overlay"><span><AudioLines size={20}/></span><small>ASCOLTA L&apos;ANTEPRIMA</small></div>}
              </div>
              <div className="soundcheck-question-copy"><span className="soundcheck-kicker">{reveal ? "REVEAL" : "RICONOSCI IL BRANO"}</span><h1>{reveal ? reveal.reveal.title : "Che canzone è?"}</h1><p>{reveal ? reveal.reveal.artistName : "Ascolta con attenzione e scegli la risposta corretta."}</p>
                <div className="soundcheck-audio-controls"><button type="button" onClick={() => void replay()}><RefreshCw size={15}/> {audioPlaying ? "IN RIPRODUZIONE" : "RIASCOLTA"}</button>{canPlayAudio && <button type="button" onClick={() => void replay()}><Play size={15}/> RIPRODUCI</button>}<span><AudioLines size={14}/> ANTEPRIMA MAX 30″</span></div>
              </div>
            </div>
            {gameState.question?.timerSeconds ? <div className="soundcheck-timer-row"><span>TEMPO</span><strong className={gameState.secondsRemaining <= 5 ? "is-urgent" : ""}>{Math.ceil(gameState.secondsRemaining)}″</strong><div><i style={{ width: Math.max(0, Math.min(100, gameState.secondsRemaining / gameState.question.timerSeconds * 100)) + "%" }}/></div></div> : <div className="soundcheck-no-timer"><AudioLines size={14}/> NESSUN LIMITE DI TEMPO</div>}
            <div className="soundcheck-answer-grid">
              {(reveal?.reveal.choices ?? gameState.question?.choices ?? []).map(choice => {
                const isCorrect = reveal?.correctChoiceId === choice.id;
                const isSelectedWrong = reveal && !reveal.correct && choice.id === reveal.selectedChoiceId;
                return <button type="button" key={choice.id} disabled={busy || Boolean(reveal) || gameState.participant.answered || gameState.session.status !== "ACTIVE"} className={reveal && isCorrect ? "is-correct" : isSelectedWrong ? "is-wrong" : ""} onClick={() => void answer(choice.id)}><span>{choice.title}</span><small>{choice.artist}</small>{reveal && isCorrect && <Check size={17}/>}</button>;
              })}
            </div>
            {reveal && <div className={"soundcheck-reveal-banner " + (reveal.correct ? "is-correct" : "is-wrong")}><strong>{reveal.correct ? "Esatto!" : reveal.status === "SKIPPED" ? "Brano saltato" : "Non è questa."}</strong><span>{reveal.correct ? "+" + formatScore(reveal.points) + " punti" : formatScore(reveal.points) + " punti"} · {reveal.reveal.title} — {reveal.reveal.artistName}</span></div>}
            {!reveal && gameState.participant.answered && gameState.session.gameType === "BATTLE_ROYALE" && <div className="soundcheck-waiting-message"><LoaderCircle size={17} className="soundcheck-spin"/> Hai già risposto. Gli altri giocatori possono ancora tentare.</div>}
            {!reveal && !gameState.participant.answered && <button type="button" className="soundcheck-skip-button" disabled={busy} onClick={() => void skip()}><SkipForward size={15}/> SALTA BRANO <small>−0,50 se la penalità è attiva</small></button>}
          </div>
          <aside className="soundcheck-game-sidebar">
            <div className="soundcheck-panel"><div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">LA TUA PARTITA</span><h2>Statistiche</h2></div></div><div className="soundcheck-stat-grid"><div><strong>{formatScore(gameState.participant.score)}</strong><small>Punti</small></div><div><strong>{gameState.participant.correct}</strong><small>Corrette</small></div><div><strong>{gameState.participant.wrong}</strong><small>Errori</small></div><div><strong>{gameState.participant.skipped}</strong><small>Skip</small></div></div>{gameState.session.mode === "TOP_FAN" && <div className="soundcheck-topfan-live"><span>STIMA PROVVISORIA</span><strong>{formatScore(gameState.participant.normalizedScore)}%</strong><small>{gameState.participant.tier}</small></div>}
            <div className="soundcheck-combo-line"><span>Combo attuale</span><strong>×{gameState.participant.combo}</strong></div><div className="soundcheck-combo-line"><span>Miglior combo</span><strong>×{gameState.participant.bestCombo}</strong></div></div>
            <div className="soundcheck-panel"><div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">CLASSIFICA LIVE</span><h2>In partita</h2></div><Users size={16}/></div><div className="soundcheck-score-list">{sortedParticipants.map(player => {const rank = sortedParticipants.findIndex(item => Number(item.score) === Number(player.score)) + 1; return <div key={player.userId}><span>{String(rank).padStart(2, "0")}</span><strong>{player.displayName}{player.userId === currentUserId ? " (tu)" : ""}</strong><b>{formatScore(player.score)}</b></div>;})}</div><p className="soundcheck-note">I punteggi pari condividono la stessa posizione.</p></div>
          </aside>
        </section>
      </>}

      {view === "RESULT" && gameState && <>
        <section className="soundcheck-result-screen">
          <span className="soundcheck-kicker">SOUNDcheck · RISULTATO</span>{gameState.session.status !== "COMPLETED" && <p className="soundcheck-note">La tua partita è terminata. Gli altri giocatori possono ancora completare la loro sfida.</p>}<div className="soundcheck-result-icon"><Trophy size={32}/></div><h1>Hai lasciato<br/><em>il segno.</em></h1>
          {gameState.session.mode === "TOP_FAN" && <div className="soundcheck-topfan-score"><strong>{formatScore(gameState.participant.normalizedScore)}%</strong><span>{gameState.participant.tier}</span><small>Fascia di prestazione calcolata sul punteggio di questa partita, non un percentile statistico rispetto agli altri utenti.</small></div>}
          <div className="soundcheck-result-stats"><div><strong>{formatScore(gameState.participant.score)}</strong><small>Punteggio</small></div><div><strong>{gameState.participant.correct}</strong><small>Corrette</small></div><div><strong>{gameState.participant.bestCombo}</strong><small>Miglior combo</small></div></div>
          <div className="soundcheck-panel soundcheck-result-leaderboard"><div className="soundcheck-panel-heading"><div><span className="soundcheck-kicker">CLASSIFICA FINALE</span><h2>Risultati</h2></div></div>{sortedParticipants.map(player => {const rank = sortedParticipants.findIndex(item => Number(item.score) === Number(player.score)) + 1; return <div className="soundcheck-result-player" key={player.userId}><span>{String(rank).padStart(2, "0")}</span><strong>{player.displayName}{player.userId === currentUserId ? " · Tu" : ""}</strong><b>{formatScore(player.score)} pt</b></div>;})}<p className="soundcheck-note">Le parità sono classificate ex aequo.</p></div>
          <div className="soundcheck-result-actions"><Link href="/profile/soundcheck" className="soundcheck-secondary-button"><Crown size={15}/> LA MIA COLLEZIONE</Link><button type="button" className="soundcheck-primary-button" onClick={() => { setSessionId(""); setGameState(null); setView("HUB"); void loadBadges(); void loadLobbies(); }}>TORNA A SOUNDCHECK <ArrowRight size={17}/></button></div>
        </section>
      </>}

      {error && <div className="soundcheck-toast soundcheck-error" role="alert">{error}<button type="button" onClick={() => setError("")}><X size={14}/></button></div>}
      {message && <div className="soundcheck-toast" role="status">{message}<button type="button" onClick={() => setMessage("")}><X size={14}/></button></div>}
      {busy && view !== "SETUP" && <span className="soundcheck-global-loading"><LoaderCircle size={15} className="soundcheck-spin"/> Connessione</span>}
      <footer className="soundcheck-footer"><span>RENQD · SOUNDcheck</span><span>ASCOLTA. INDOVINA. COLLEZIONA.</span></footer>
    </main>
  );
}
