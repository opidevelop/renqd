"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, AudioLines, Check, Clock3, Crown, Disc3, Headphones,
  LoaderCircle, ListMusic, Medal, Music2, Play, Plus, RefreshCw, Save, Shuffle, SkipForward, Sparkles,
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

      <header className="sc-header">
        <Link href="/home" className="sc-brand" aria-label="Torna a Renqd"><span className="sc-brand-mark"><AudioLines size={19}/></span><span>renqd<span className="sc-brand-dot">.</span></span></Link>
        <div className="sc-header-center"><span className="sc-header-rule"/> <span>SOUNDCHECK</span> <span className="sc-header-rule"/></div>
        <div className="sc-header-user"><span className="sc-user-avatar">{username.slice(0,1).toUpperCase()}</span><span>@{username}</span></div>
      </header>

      {view === "HUB" && <>
        <section className="sc-hero">
          <div className="sc-hero-copy">
            <span className="sc-eyebrow"><i/> IL GIOCO DELLA MUSICA, A MODO TUO</span>
            <h1>Quanto conosci<br/><em>la musica?</em></h1>
            <p>Ascolta un frammento. Riconosci il brano. Dimostra quanto ne sai. Da solo o con gli amici.</p>
            <div className="sc-hero-actions">
              <button type="button" className="sc-button sc-button-dark" onClick={() => openSetup("GUESS_THE_SONG")}><Play size={16} fill="currentColor"/> Inizia a giocare</button>
              <a href="#sc-modes" className="sc-text-link">Scopri le modalità <ArrowRight size={15}/></a>
            </div>
            <div className="sc-hero-facts"><span><Headphones size={15}/> Anteprime musicali</span><span><Users size={15}/> Fino a 8 giocatori</span><span><Trophy size={15}/> Record e badge</span></div>
          </div>
          <div className="sc-hero-art" aria-hidden="true">
            <div className="sc-vinyl"><div className="sc-vinyl-label"><AudioLines size={27}/><small>RENQD<br/>SOUND</small></div></div>
            <div className="sc-waveform sc-waveform-one">{Array.from({length:25},(_,i)=><i key={i} style={{height:(12+((i*17)%47))+"px"}}/>)}</div>
            <div className="sc-waveform sc-waveform-two">{Array.from({length:17},(_,i)=><i key={i} style={{height:(9+((i*13)%31))+"px"}}/>)}</div>
            <span className="sc-art-sticker sc-sticker-one">PLAY IT<br/>LOUD</span><span className="sc-art-sticker sc-sticker-two">01 — 02</span>
            <span className="sc-art-orbit sc-orbit-one"/><span className="sc-art-orbit sc-orbit-two"/>
          </div>
          <div className="sc-hero-bottom"><span>01 / ASCOLTA</span><span>02 / INDOVINA</span><span>03 / COLLEZIONA</span><span className="sc-hero-bottom-note">IL TUO PALCO È QUI <ArrowDownRight size={15}/></span></div>
        </section>

        <section className="sc-section sc-modes-section" id="sc-modes">
          <div className="sc-section-heading"><div><span className="sc-overline">SCEGLI LA TUA SFIDA</span><h2>Due modi di <em>giocare.</em></h2></div><p>Un solo obiettivo: dimostrare che la musica non ha segreti per te.</p></div>
          <div className="sc-mode-grid">
            <button type="button" className="sc-mode-card sc-mode-guess" onClick={() => openSetup("GUESS_THE_SONG")}>
              <span className="sc-mode-number">01 <span>GUESS THE SONG</span></span>
              <span className="sc-mode-illustration"><span className="sc-disc-disc"><Music2 size={42}/></span><i className="sc-note-one">♪</i><i className="sc-note-two">♫</i></span>
              <span className="sc-mode-content"><strong>Guess the Song</strong><small>Riconosci il brano da pochi secondi di anteprima. Scegli categorie, generi, artisti e playlist.</small><span className="sc-mode-cta">Crea la tua partita <ArrowUpRight size={17}/></span></span>
            </button>
            <button type="button" className="sc-mode-card sc-mode-fan" onClick={() => openSetup("TOP_FAN")}>
              <span className="sc-mode-number">02 <span>TOP FAN</span></span>
              <span className="sc-mode-illustration"><span className="sc-fan-star"><Crown size={45}/></span><i className="sc-fan-spark sc-fan-spark-one">✳</i><i className="sc-fan-spark sc-fan-spark-two">✦</i></span>
              <span className="sc-mode-content"><strong>Top Fan</strong><small>Conosci davvero ogni album, singolo, live e remix del tuo artista preferito?</small><span className="sc-mode-cta">Metti alla prova la tua fanbase <ArrowUpRight size={17}/></span></span>
            </button>
          </div>
        </section>

        <section className="sc-section sc-community-section">
          <div className="sc-section-heading"><div><span className="sc-overline">INCONTRA GLI ALTRI PLAYER</span><h2>La musica è più bella <em>insieme.</em></h2></div><button type="button" className="sc-icon-button" onClick={() => void loadLobbies()} aria-label="Aggiorna lobby"><RefreshCw size={17}/></button></div>
          <div className="sc-community-grid">
            <div className="sc-surface sc-lobbies-card">
              <div className="sc-surface-heading"><div><span className="sc-overline">LOBBY APERTE</span><h3>Entra in partita</h3></div><span className="sc-live-label"><i/> LIVE</span></div>
              {lobbies.length ? <div className="sc-lobby-list">{lobbies.map(lobby => <div className="sc-lobby-row" key={lobby.id}><span className="sc-lobby-symbol">{lobby.mode === "TOP_FAN" ? <Crown size={18}/> : <Music2 size={18}/>}</span><span className="sc-lobby-info"><strong>{lobby.mode === "TOP_FAN" ? "Top Fan" : "Guess the Song"}</strong><small>{lobby.owner} · {gameTypeLabel(lobby.gameType)} · {lobby.questionCount} brani</small></span><span className="sc-lobby-players"><Users size={13}/>{lobby.participants}/8</span><button type="button" disabled={busy || lobby.participants >= 8} onClick={() => void joinLobby(lobby.id)}>Entra <ArrowUpRight size={14}/></button></div>)}</div> : <div className="sc-empty-state"><span className="sc-empty-icon"><Users size={22}/></span><strong>Nessuna lobby aperta</strong><p>Apri una partita multiplayer e aspetta che gli altri si uniscano.</p></div>}
            </div>
            <div className="sc-surface sc-collection-card">
              <div className="sc-surface-heading"><div><span className="sc-overline">LA TUA COLLEZIONE</span><h3>Badge Top Fan</h3></div><Link href="/profile/soundcheck" className="sc-inline-link">Vedi tutto <ArrowUpRight size={14}/></Link></div>
              {badges.length ? <div className="sc-badge-preview">{badges.slice(0,4).map(badge => <div className="sc-badge-row" key={badge.artistId}><span className="sc-badge-medal"><Crown size={17}/></span><span><strong>{badge.artistName}</strong><small>{badgeLabel(badge.tier)} · {formatScore(badge.score)}%</small></span><ArrowUpRight size={14}/></div>)}</div> : <div className="sc-empty-state"><span className="sc-empty-icon sc-empty-medal"><Medal size={22}/></span><strong>La tua collezione inizia qui</strong><p>Completa una partita Top Fan per conquistare il tuo primo badge.</p><button type="button" className="sc-inline-button" onClick={() => openSetup("TOP_FAN")}>Gioca a Top Fan <ArrowRight size={14}/></button></div>}
            </div>
          </div>
        </section>

        {challenges.length > 0 && <section className="sc-section sc-saved-section"><div className="sc-section-heading"><div><span className="sc-overline">RIPRENDI DA DOVE ERI</span><h2>Le tue sfide <em>salvate.</em></h2></div></div><div className="sc-saved-grid">{challenges.map(challenge => <button key={challenge.id} type="button" className="sc-saved-card" onClick={() => { setMode(challenge.mode); setConfig({ ...DEFAULT_CONFIG, ...challenge.config }); setView("SETUP"); }}><span className="sc-saved-icon">{challenge.mode === "TOP_FAN" ? <Crown size={20}/> : <ListMusic size={20}/>}</span><span><strong>{challenge.name}</strong><small>{challenge.mode === "TOP_FAN" ? "Top Fan" : "Guess the Song"}</small></span><ArrowUpRight size={17}/></button>)}</div></section>}
      </>}

      {view === "SETUP" && <>
        <section className="sc-setup-intro"><button type="button" className="sc-back-link" onClick={() => setView("HUB")}><ArrowLeft size={15}/> Tutte le modalità</button><span className="sc-overline">CONFIGURA LA TUA ESPERIENZA</span><h1>{mode === "TOP_FAN" ? "La tua fan era." : "Scegli il tuo sound."}</h1><p>{mode === "TOP_FAN" ? "Seleziona gli artisti e dimostra quanto conosci la loro discografia." : "Costruisci la playlist perfetta per mettere alla prova il tuo orecchio."}</p><div className="sc-setup-progress"><span className="sc-progress-step is-current"><i>01</i> Brani</span><span/><span className="sc-progress-step"><i>02</i> Regole</span><span/><span className="sc-progress-step"><i>03</i> Giocatori</span></div></section>
        <section className="sc-setup-grid">
          <div className="sc-setup-main">
            {mode === "GUESS_THE_SONG" ? <>
              <div className="sc-surface sc-config-card"><div className="sc-card-title"><span className="sc-step-number">01</span><div><span className="sc-overline">IL TUO MIX</span><h2>Da dove partiamo?</h2><p>Scegli uno o più mondi musicali, poi personalizza il mix.</p></div></div>
                <div className="sc-chip-grid">{CATEGORIES.map(category => <button key={category} type="button" className={configCategories.includes(category) ? "is-selected" : ""} onClick={() => setField("categories", toggleValue(configCategories, category))}>{category}{configCategories.includes(category) && <Check size={13}/>}</button>)}</div>
                <div className="sc-field-grid"><label className="sc-field"><span>LA TUA CATEGORIA</span><input value={String(config.customCategory ?? "")} onChange={event => setField("customCategory", event.target.value)} placeholder="Es. Colonne sonore anni 2000"/></label><label className="sc-field"><span>PLAYLIST O TEMA</span><input value={String(config.playlist ?? "")} onChange={event => setField("playlist", event.target.value)} placeholder="Es. Le hit del mio viaggio"/></label></div>
              </div>
              <div className="sc-surface sc-config-card"><div className="sc-card-title"><span className="sc-step-number">02</span><div><span className="sc-overline">FILTRA I BRANI</span><h2>Rendilo tuo.</h2><p>Puoi combinare artista, genere e lingua.</p></div></div>
                <label className="sc-field"><span>ARTISTA (FACOLTATIVO)</span><input value={String(config.artist ?? "")} onChange={event => setField("artist", event.target.value)} placeholder="Cerca un artista o un gruppo"/></label>
                <div className="sc-field-block"><span className="sc-field-label">GENERI</span><div className="sc-chip-grid sc-chip-grid-compact">{GENRES.map(genre => <button key={genre} type="button" className={configGenres.includes(genre) ? "is-selected" : ""} onClick={() => setField("genres", toggleValue(configGenres, genre))}>{genre}</button>)}</div></div>
                <div className="sc-field-block"><span className="sc-field-label">LINGUE</span><div className="sc-chip-grid sc-chip-grid-compact">{LANGUAGES.map(language => <button key={language} type="button" className={configLanguages.includes(language) ? "is-selected" : ""} onClick={() => setField("languages", toggleValue(configLanguages, language))}>{language}</button>)}</div></div>
              </div>
            </> : <div className="sc-surface sc-config-card"><div className="sc-card-title"><span className="sc-step-number">01</span><div><span className="sc-overline">ARTISTI</span><h2>Chi conosci a memoria?</h2><p>Cerca uno o più artisti: distribuiremo le domande in modo equo.</p></div></div>
              <label className="sc-field"><span>CERCA NEL CATALOGO</span><div className="sc-search-field"><Music2 size={17}/><input value={artistQuery} onChange={event => { setArtistQuery(event.target.value); setArtistSearchBusy(event.target.value.trim().length >= 2); if (event.target.value.trim().length < 2) setArtistSuggestions([]); }} placeholder="Nome artista o gruppo..." autoComplete="off"/>{artistSearchBusy && <LoaderCircle size={16} className="sc-spin"/>}</div></label>
              <div className="sc-discovery-actions"><button type="button" onClick={async () => { setArtistSearchBusy(true); try { const list = await requestApi("GET", { action: "popularArtists" }) as Array<{id:string;name:string;genre:string}>; setArtistSuggestions(list ?? []); } catch { setError("Non riesco a caricare gli artisti popolari."); } finally { setArtistSearchBusy(false); } }}><Sparkles size={14}/> Artisti popolari</button><button type="button" onClick={async () => { setArtistSearchBusy(true); try { const list = await requestApi("GET", { action: "popularArtists" }) as Array<{id:string;name:string;genre:string}>; if (list?.length) { const chosen = list[Math.floor(Math.random() * list.length)]; setField("artists", [...new Set([...selectedArtists, chosen.name])]); } } catch { setError("Non riesco a selezionare un artista casuale."); } finally { setArtistSearchBusy(false); } }}><Shuffle size={14}/> Sorprendimi</button></div>
              {artistSuggestions.length > 0 && <div className="sc-suggestion-list">{artistSuggestions.map(artist => <button type="button" key={artist.id} onClick={() => { setField("artists", [...new Set([...selectedArtists, artist.name])]); setArtistQuery(""); setArtistSuggestions([]); }}><span><strong>{artist.name}</strong><small>{artist.genre}</small></span><Plus size={16}/></button>)}</div>}
              {selectedArtists.length > 0 && <div className="sc-selected-artists"><span className="sc-field-label">I TUOI ARTISTI</span><div>{selectedArtists.map(artist => <button type="button" key={artist} onClick={() => setField("artists", selectedArtists.filter(item => item !== artist))}>{artist}<X size={13}/></button>)}</div></div>}
              <label className="sc-switch-row"><span><strong>Includi featuring e collaborazioni</strong><small>Conta anche i brani in cui l&apos;artista è ospite o co-interprete.</small></span><input type="checkbox" checked={config.includeFeaturing !== false} onChange={event => setField("includeFeaturing", event.target.checked)}/></label>
              <div className="sc-catalog-note"><Disc3 size={18}/><span><strong>Discografia disponibile</strong><small>Usiamo il catalogo musicale già integrato in Renqd. Live, remix e versioni alternative restano distinte quando identificate separatamente.</small></span></div>
            </div>}

            <div className="sc-surface sc-config-card"><div className="sc-card-title"><span className="sc-step-number">{mode === "TOP_FAN" ? "02" : "03"}</span><div><span className="sc-overline">IL RITMO</span><h2>Quanto vuoi metterti alla prova?</h2><p>Decidi difficoltà, lunghezza e tempo a disposizione.</p></div></div>
              <div className="sc-setting-row"><span><strong>Difficoltà</strong><small>{mode === "TOP_FAN" ? "Random assegna un livello diverso a ogni brano." : "Scegli il livello della selezione."}</small></span><div className="sc-segmented">{(mode === "TOP_FAN" ? ["Easy", "Medium", "Hard", "Random"] : ["Easy", "Medium", "Hard"]).map(item => <button key={item} type="button" className={config.difficulty === item ? "is-selected" : ""} onClick={() => { setField("difficulty", item); if (mode === "GUESS_THE_SONG") { setField("timerEnabled", item !== "Easy"); setField("timerSeconds", item === "Hard" ? 12 : 20); } }}>{item}</button>)}</div></div>
              <label className="sc-range-field"><span><strong>Numero di domande</strong><b>{Number(config.questionCount ?? 10)} brani</b></span><input type="range" min="5" max="50" step="1" value={Number(config.questionCount ?? 10)} onChange={event => setField("questionCount", Number(event.target.value))}/><small>Da 5 a 50 · 10 domande consigliate</small></label>
              {mode === "GUESS_THE_SONG" ? <><label className="sc-switch-row"><span><strong>Timer attivo</strong><small>Personalizza il tempo per ogni risposta.</small></span><input type="checkbox" checked={config.timerEnabled !== false} onChange={event => setField("timerEnabled", event.target.checked)}/></label>{config.timerEnabled !== false && <label className="sc-range-field"><span><strong>Tempo per domanda</strong><b>{Number(config.timerSeconds ?? 20)} secondi</b></span><input type="range" min="5" max="60" step="1" value={Number(config.timerSeconds ?? 20)} onChange={event => setField("timerSeconds", Number(event.target.value))}/></label>}</> : <div className="sc-info-strip"><Clock3 size={17}/><span>Easy senza timer · Medium e Hard con 20 secondi · Random assegna il tempo in base alla difficoltà.</span></div>}
              <div className="sc-setting-row sc-preview-setting"><span><strong>Inizio dell&apos;anteprima</strong><small>Casuale solo se il file consente di spostare la riproduzione.</small></span><div className="sc-segmented"><button type="button" className={config.previewStart === "BEGINNING" ? "is-selected" : ""} onClick={() => setField("previewStart", "BEGINNING")}>Dall&apos;inizio</button><button type="button" className={config.previewStart === "RANDOM" ? "is-selected" : ""} onClick={() => setField("previewStart", "RANDOM")}>Casuale</button></div></div>
              <div className="sc-info-strip"><Headphones size={17}/><span>Anteprima fino a 30 secondi, se fornita dal catalogo. La durata effettiva può essere inferiore.</span></div>
            </div>
          </div>

          <aside className="sc-setup-aside">
            <div className="sc-surface sc-aside-card"><span className="sc-overline">CON CHI GIOCHI?</span><h3>Scegli il formato.</h3>
              <div className="sc-game-types">{(["SOLO", "BATTLE_ROYALE", "PARALLEL_PLAY"] as GameType[]).map(type => <button type="button" key={type} className={gameType === type ? "is-selected" : ""} onClick={() => setGameType(type)}><span className="sc-radio-mark"/><span><strong>{gameTypeLabel(type)}</strong><small>{type === "SOLO" ? "Una sfida tutta tua." : type === "BATTLE_ROYALE" ? "Una domanda condivisa, il primo a indovinare conquista il punto." : "Stesse domande, ognuno con il proprio ritmo."}</small></span></button>)}</div>
              {gameType !== "SOLO" && <div className="sc-info-strip"><Users size={17}/><span>Lobby interna a Renqd · fino a 8 account approvati.</span></div>}
            </div>
            <div className="sc-surface sc-aside-card"><span className="sc-overline">IL PUNTEGGIO</span><h3>Le regole del gioco.</h3>
              <div className="sc-scoring-list">{[["speedBonus", "Bonus velocità", "Fino a +0,50 in base al tempo residuo."], ["comboMultipliers", "Combo progressive", "Da ×1,25 fino a ×2 per le serie corrette."], ["wrongPenalty", "Penalità errore", "−0,25 punti per risposta sbagliata."], ["skipPenalty", "Penalità skip", "−0,50 punti per brano saltato."]].map(([key,title,description]) => <label key={key}><span><strong>{title}</strong><small>{description}</small></span><input type="checkbox" checked={config[key] !== false} onChange={event => setField(key, event.target.checked)}/></label>)}</div>
              <p className="sc-scoring-footnote">1 punto base per ogni risposta corretta. Errori e skip azzerano la combo.</p>
            </div>
            <div className="sc-surface sc-start-card"><span className="sc-overline">PRONTO QUANDO VUOI</span><label className="sc-field"><span>NOME DELLA SFIDA SALVATA</span><input value={challengeName} onChange={event => setChallengeName(event.target.value)} placeholder="Es. Pop senza errori"/></label><button type="button" className="sc-button sc-button-outline" onClick={() => void saveChallenge()} disabled={busy}><Save size={16}/> Salva configurazione</button><button type="button" className="sc-button sc-button-primary sc-start-button" onClick={() => void createGame()} disabled={busy}>{busy ? <LoaderCircle size={17} className="sc-spin"/> : <Play size={16} fill="currentColor"/>}<span>{busy ? "Preparazione..." : gameType === "SOLO" ? "Inizia la partita" : "Crea la lobby"}</span><ArrowRight size={17}/></button></div>
          </aside>
        </section>
      </>}

      {view === "LOBBY" && gameState && <>
        <section className="sc-waiting-screen"><button type="button" className="sc-back-link" onClick={() => void exitGame()}><X size={15}/> Esci dalla lobby</button><div className="sc-waiting-hero"><span className="sc-overline">LA SFIDA STA PER INIZIARE</span><span className="sc-waiting-icon"><Users size={29}/></span><h1>La squadra è <em>pronta?</em></h1><p>{gameState.session.mode === "TOP_FAN" ? "Top Fan" : "Guess the Song"} · {gameTypeLabel(gameState.session.gameType)} · {gameState.session.totalQuestions} domande</p></div>
          <div className="sc-surface sc-waiting-card"><div className="sc-surface-heading"><div><span className="sc-overline">I GIOCATORI</span><h3>{gameState.participants.length} <small>/ 8 partecipanti</small></h3></div><span className="sc-live-label"><i/> IN ATTESA</span></div><div className="sc-participant-grid">{gameState.participants.map((player,index) => <div className="sc-participant" key={player.userId}><span>{player.displayName.slice(0,1).toUpperCase()}</span><strong>{player.displayName}</strong>{player.userId === currentUserId && <small>Tu</small>}{player.userId === gameState.session.ownerId && <Crown size={14}/>}</div>)}</div><p className="sc-waiting-note">La lobby è visibile agli account approvati di Renqd. Servono almeno due giocatori per iniziare.</p>{gameState.session.ownerId === currentUserId ? <button type="button" className="sc-button sc-button-primary sc-waiting-start" disabled={busy || gameState.participants.length < 2} onClick={() => void startLobby()}><Play size={16} fill="currentColor"/> Avvia la partita <ArrowRight size={16}/></button> : <div className="sc-host-wait"><LoaderCircle size={17} className="sc-spin"/> In attesa che l&apos;organizzatore avvii la partita.</div>}</div>
        </section>
      </>}

      {view === "GAME" && gameState && <>
        <section className="sc-game-header"><button type="button" className="sc-back-link" onClick={() => void exitGame()}><X size={15}/> Esci</button><div><span className="sc-overline">{gameState.session.mode === "TOP_FAN" ? "TOP FAN" : "GUESS THE SONG"}</span><strong>{gameTypeLabel(gameState.session.gameType)}</strong></div><span className="sc-game-points"><Trophy size={16}/>{formatScore(gameState.participant.score)} pt</span></section>
        <section className="sc-game-layout">
          <div className="sc-game-main">
            <div className="sc-question-heading"><div><span className="sc-overline">DOMANDA {Math.min(gameState.session.currentQuestion + 1, gameState.session.totalQuestions)} DI {gameState.session.totalQuestions}</span><h1>Riconosci <em>il brano.</em></h1></div><span className="sc-difficulty-pill">{gameState.question?.difficulty ?? "—"}</span></div>
            <div className="sc-question-progress"><i style={{width:Math.min(100,(gameState.session.currentQuestion/gameState.session.totalQuestions)*100)+"%"}}/></div>
            <div className="sc-track-card"><div className="sc-track-art">{reveal?.reveal.artworkUrl ? <img src={reveal.reveal.artworkUrl} alt="Copertina del brano"/> : <span><AudioLines size={46}/></span>}{!reveal && <i className="sc-track-art-play"><AudioLines size={18}/></i>}</div><div className="sc-track-copy"><span className="sc-overline">{reveal ? "ECCO LA RISPOSTA" : "IN ASCOLTO"}</span><h2>{reveal ? reveal.reveal.title : "Che canzone è?"}</h2><p>{reveal ? reveal.reveal.artistName : "Ascolta l&apos;anteprima e scegli tra le quattro opzioni."}</p><div className="sc-track-controls"><button type="button" onClick={() => void replay()}><RefreshCw size={15}/>{audioPlaying ? "In riproduzione" : "Riascolta"}</button>{canPlayAudio && <button type="button" onClick={() => void replay()}><Play size={15}/>Riproduci</button>}<span><Headphones size={14}/> Preview max 30″</span></div></div></div>
            {gameState.question?.timerSeconds ? <div className="sc-timer-panel"><div><span className="sc-overline">TEMPO RIMANENTE</span><strong className={gameState.secondsRemaining <= 5 ? "is-urgent" : ""}>{Math.ceil(gameState.secondsRemaining)}<small>s</small></strong></div><div className="sc-timer-track"><i style={{width:Math.max(0,Math.min(100,gameState.secondsRemaining/gameState.question.timerSeconds*100))+"%"}}/></div></div> : <div className="sc-no-timer"><AudioLines size={15}/> Nessun limite di tempo: prenditi il tuo tempo.</div>}
            <div className="sc-answer-heading"><span className="sc-overline">SCEGLI LA RISPOSTA</span><small>Una sola è corretta</small></div>
            <div className="sc-answer-grid">{(reveal?.reveal.choices ?? gameState.question?.choices ?? []).map((choice,index) => {const isCorrect=reveal?.correctChoiceId===choice.id;const isSelectedWrong=reveal&&!reveal.correct&&choice.id===reveal.selectedChoiceId;return <button type="button" key={choice.id} disabled={busy||Boolean(reveal)||gameState.participant.answered||gameState.session.status!=="ACTIVE"} className={reveal&&isCorrect?"is-correct":isSelectedWrong?"is-wrong":""} onClick={() => void answer(choice.id)}><span className="sc-answer-letter">{String.fromCharCode(65+index)}</span><span className="sc-answer-copy"><strong>{choice.title}</strong><small>{choice.artist}</small></span>{reveal&&isCorrect?<Check size={18}/>:<ArrowUpRight size={16}/>}</button>;})}</div>
            {reveal&&<div className={"sc-answer-feedback "+(reveal.correct?"is-correct":"is-wrong")}><span className="sc-feedback-icon">{reveal.correct?<Check size={21}/>:<X size={21}/>}</span><span><strong>{reveal.correct?"Esatto!":reveal.status==="SKIPPED"?"Brano saltato":"Non è questa."}</strong><small>{reveal.correct?"+"+formatScore(reveal.points):formatScore(reveal.points)} punti · {reveal.reveal.title} — {reveal.reveal.artistName}</small></span></div>}
            {!reveal&&gameState.participant.answered&&gameState.session.gameType==="BATTLE_ROYALE"&&<div className="sc-host-wait"><LoaderCircle size={17} className="sc-spin"/> Hai già risposto. Gli altri giocatori possono ancora tentare.</div>}
            {!reveal&&!gameState.participant.answered&&<button type="button" className="sc-skip-button" disabled={busy} onClick={() => void skip()}><SkipForward size={15}/> Salta questo brano <small>−0,50 se la penalità è attiva</small></button>}
          </div>
          <aside className="sc-game-aside"><div className="sc-surface sc-game-stats"><span className="sc-overline">LA TUA PARTITA</span><h3>Il tuo andamento</h3><div className="sc-stats-grid"><div><strong>{formatScore(gameState.participant.score)}</strong><small>Punti</small></div><div><strong>{gameState.participant.correct}</strong><small>Corrette</small></div><div><strong>{gameState.participant.wrong}</strong><small>Errori</small></div><div><strong>{gameState.participant.skipped}</strong><small>Skip</small></div></div>{gameState.session.mode === "TOP_FAN" && <div className="sc-live-score"><span>FASCIA PROVVISORIA</span><strong>{formatScore(gameState.participant.normalizedScore)}%</strong><small>{gameState.participant.tier}</small></div>}<div className="sc-combo-row"><span>Combo attuale</span><strong>×{gameState.participant.combo}</strong></div><div className="sc-combo-row"><span>Miglior combo</span><strong>×{gameState.participant.bestCombo}</strong></div></div>
            <div className="sc-surface sc-leaderboard"><div className="sc-surface-heading"><div><span className="sc-overline">IN TEMPO REALE</span><h3>Classifica</h3></div><Users size={17}/></div>{sortedParticipants.map(player => {const rank=sortedParticipants.findIndex(item=>Number(item.score)===Number(player.score))+1;return <div className="sc-rank-row" key={player.userId}><span>{String(rank).padStart(2,"0")}</span><strong>{player.displayName}{player.userId===currentUserId?" · Tu":""}</strong><b>{formatScore(player.score)}</b></div>;})}<p>I punteggi pari condividono la stessa posizione.</p></div></aside>
        </section>
      </>}

      {view === "RESULT" && gameState && <>
        <section className="sc-result-screen"><span className="sc-overline">SOUNDCHECK · RISULTATO FINALE</span><div className="sc-result-art"><Trophy size={37}/><span>✦</span></div><h1>Hai lasciato <em>il segno.</em></h1><p className="sc-result-intro">La tua partita è finita. Ecco come è andata.</p>
          {gameState.session.mode === "TOP_FAN" && <div className="sc-final-fan-score"><strong>{formatScore(gameState.participant.normalizedScore)}<small>%</small></strong><span>{gameState.participant.tier}</span><p>Fascia di prestazione calcolata sul punteggio di questa partita, non un percentile statistico rispetto agli altri utenti.</p></div>}
          <div className="sc-result-metrics"><div><strong>{formatScore(gameState.participant.score)}</strong><small>Punteggio totale</small></div><div><strong>{gameState.participant.correct}</strong><small>Risposte corrette</small></div><div><strong>{gameState.participant.bestCombo}</strong><small>Miglior combo</small></div></div>
          <div className="sc-surface sc-final-ranking"><div className="sc-surface-heading"><div><span className="sc-overline">RISULTATI</span><h3>Classifica finale</h3></div><Trophy size={18}/></div>{sortedParticipants.map(player => {const rank=sortedParticipants.findIndex(item=>Number(item.score)===Number(player.score))+1;return <div className="sc-rank-row" key={player.userId}><span>{String(rank).padStart(2,"0")}</span><strong>{player.displayName}{player.userId===currentUserId?" · Tu":""}</strong><b>{formatScore(player.score)} pt</b></div>;})}<p>I punteggi pari sono classificati ex aequo.</p></div>
          <div className="sc-result-actions"><Link href="/profile/soundcheck" className="sc-button sc-button-outline"><Crown size={16}/> La mia collezione</Link><button type="button" className="sc-button sc-button-primary" onClick={() => { setSessionId(""); setGameState(null); setView("HUB"); void loadBadges(); void loadLobbies(); }}>Torna a Soundcheck <ArrowRight size={16}/></button></div>
        </section>
      </>}

      {error && <div className="sc-toast sc-toast-error" role="alert">{error}<button type="button" onClick={() => setError("")}><X size={14}/></button></div>}
      {message && <div className="sc-toast" role="status">{message}<button type="button" onClick={() => setMessage("")}><X size={14}/></button></div>}
      {busy && view !== "SETUP" && <span className="sc-connection-status"><LoaderCircle size={14} className="sc-spin"/> Connessione</span>}
      <footer className="sc-footer"><span>RENQD / SOUNDCHECK</span><span>ASCOLTA · INDOVINA · COLLEZIONA</span></footer>
    </main>
  );
}
