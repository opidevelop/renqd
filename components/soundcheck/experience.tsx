"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, AudioLines, Check, Clock3, Crown, Disc3, Headphones,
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
  id: string; title?: string; artistName: string; artistId: string; artworkUrl?: string;
  previewUrl: string; previewStart: "BEGINNING" | "RANDOM"; previewLimitSeconds: number;
  timerSeconds: number; difficulty: string; choices?: Choice[];
};
type GameState = {
  session: { id: string; ownerId: string; mode: GameMode; gameType: GameType; status: string; currentQuestion: number; totalQuestions: number; config: Record<string, unknown> };
  participant: { userId: string; score: number; correct: number; wrong: number; skipped: number; combo: number; bestCombo: number; answered: boolean; status: string; normalizedScore: number; tier: string; answerAttempts?: number };
  question: Question | null;
  secondsRemaining: number;
  participants: Array<{ userId: string; displayName: string; username?: string; score: number; correct: number; wrong: number; skipped: number; combo: number; bestCombo: number; status: string }>;
};
type Reveal = { correct: boolean; points: number; correctChoiceId: string; reveal: Question; status: string; selectedChoiceId?: string };
type SoundcheckInvite = { id: string; sessionId: string; username: string; displayName: string; mode: GameMode; gameType: GameType; createdAt: string; participants: number };
type SoundcheckUser = { user_id: string; username: string; display_name: string; avatar_url: string | null };

const CATEGORIES = ["Italian Hits", "International Hits", "Eurovision", "Sanremo", "Disney", "TikTok", "Summer Hits"];
const GENRES = ["Pop", "Dance", "Rock", "Hip-Hop/Rap", "R&B", "Indie", "Soundtrack", "Latin", "K-Pop", "Classical"];
const LANGUAGES = ["Italiano", "Inglese", "Spagnolo", "Francese", "Tedesco", "Portoghese", "Giapponese", "Coreano"];
const DEFAULT_CONFIG: Record<string, unknown> = {
  categories: ["Italian Hits", "International Hits"], genres: [], languages: ["Italiano", "Inglese"],
  artist: "", playlist: "", customCategory: "", artists: [], difficulty: "Medium",
  questionCount: 10, timerEnabled: true, timerSeconds: 20,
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
  if (tier === "FAN_NUMBER_1") return "Fan numero 1";
  if (tier === "TOP_0_1") return "Top 0,1%";
  if (tier === "TOP_1") return "Top 1%";
  const match = /^TOP_(\d+)%?$/.exec(tier);
  if (match) return "Top " + match[1] + "%";
  return tier;
}
function gameTypeLabel(type: GameType) {
  return type === "SOLO" ? "In solitaria" : type === "BATTLE_ROYALE" ? "Battle Royale" : "Parallel Play";
}

export function SoundcheckExperience({
  initialLobbies, initialBadges, initialChallenges, currentUserId,
}: {
  initialLobbies: Lobby[]; initialBadges: Badge[]; initialChallenges: Challenge[];
  currentUserId: string; username: string;
}) {
  const [view, setView] = useState<View>("HUB");
  const [wizardStep, setWizardStep] = useState(1);
  const [mode, setMode] = useState<GameMode>("GUESS_THE_SONG");
  const [gameType, setGameType] = useState<GameType>("SOLO");
  const [config, setConfig] = useState<Record<string, unknown>>(DEFAULT_CONFIG);
  const [lobbies, setLobbies] = useState(initialLobbies);
  const [invites, setInvites] = useState<SoundcheckInvite[]>([]);
  const [inviteQuery, setInviteQuery] = useState("");
  const [inviteSuggestions, setInviteSuggestions] = useState<SoundcheckUser[]>([]);
  const [inviteSearchBusy, setInviteSearchBusy] = useState(false);
  const [sentInvites, setSentInvites] = useState<string[]>([]);
  const [badges, setBadges] = useState(initialBadges);
  const [challenges, setChallenges] = useState(initialChallenges);
  const [sessionId, setSessionId] = useState("");
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [hardAnswerState, setHardAnswerState] = useState({ questionKey: "", value: "" });
  const [hardAttemptsState, setHardAttemptsState] = useState({ questionKey: "", value: 0 });
  const [challengeName, setChallengeName] = useState("");
  const [artistQuery, setArtistQuery] = useState("");
  const [artistSuggestions, setArtistSuggestions] = useState<Array<{id:string;name:string;genre:string}>>([]);
  const [artistSearchBusy, setArtistSearchBusy] = useState(false);
  const [canPlayAudio, setCanPlayAudio] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const playStartRef = useRef(0);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionKey = sessionId + ":" + (gameState?.question?.id ?? "");
  const hardAnswer = hardAnswerState.questionKey === questionKey ? hardAnswerState.value : "";
  const setHardAnswer = (value: string) => setHardAnswerState({ questionKey, value });
  const hardAttempts = hardAttemptsState.questionKey === questionKey ? hardAttemptsState.value : (gameState?.participant.answerAttempts ?? 0);
  const setHardAttempts = (value: number) => setHardAttemptsState({ questionKey, value });
  const questionPreviewUrl = gameState?.question?.previewUrl;
  const questionPreviewStart = gameState?.question?.previewStart;
  const questionPreviewLimitSeconds = gameState?.question?.previewLimitSeconds ?? 30;

  const setField = (key: string, value: unknown) => setConfig(current => ({ ...current, [key]: value }));
  const loadLobbies = useCallback(async () => {
    try { setLobbies((await requestApi("GET", { action: "lobbies" }) as Lobby[]) ?? []); } catch { /* Keep the last known lobby list. */ }
  }, []);
  const loadInvites = useCallback(async () => {
    try {
      const result = await requestApi("GET", { action: "invites" }) as SoundcheckInvite[];
      setInvites(Array.isArray(result) ? result : []);
    } catch { /* Keep the last known invitation list. */ }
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
    const initial = window.setTimeout(() => { if (active) { void loadLobbies(); void loadInvites(); } }, 0);
    const interval = window.setInterval(() => { if (active) { void loadLobbies(); void loadInvites(); } }, 7000);
    return () => { active = false; window.clearTimeout(initial); window.clearInterval(interval); };
  }, [view, loadLobbies, loadInvites]);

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
    const query = inviteQuery.trim().replace(/^@/, "");
    if (view !== "LOBBY" || gameState?.session.ownerId !== currentUserId || query.length < 2) return;
    let active = true;
    const timeout = window.setTimeout(async () => {
      try {
        const result = await requestApi("GET", { action: "searchUsers", q: query }) as SoundcheckUser[];
        if (active) setInviteSuggestions(Array.isArray(result) ? result : []);
      } catch { if (active) setInviteSuggestions([]); }
      finally { if (active) setInviteSearchBusy(false); }
    }, 260);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [view, gameState?.session.ownerId, currentUserId, inviteQuery]);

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
    setWizardStep(1); setHardAnswer(""); setHardAttempts(0);
    setMode(nextMode); setGameType("SOLO"); setArtistSearchBusy(false); setArtistSuggestions([]); setConfig({ ...DEFAULT_CONFIG, categories: [...(DEFAULT_CONFIG.categories as string[])], languages: [...(DEFAULT_CONFIG.languages as string[])] });
    setError(""); setMessage(""); setView("SETUP");
  };

  const createGame = async () => {
    setSentInvites([]); setInviteQuery(""); setInviteSuggestions([]);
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
    setSentInvites([]); setInviteQuery(""); setInviteSuggestions([]);
    setBusy(true); setError("");
    try {
      await requestApi("POST", { action: "join", sessionId: id });
      setSessionId(id); setReveal(null); await loadState(id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Non è stato possibile entrare nella lobby."); }
    finally { setBusy(false); }
  };

  const inviteUser = async (targetUsername: string) => {
    if (!sessionId || !targetUsername.trim()) return;
    const normalizedUsername = targetUsername.trim().replace(/^@/, "");
    setBusy(true); setError("");
    try {
      await requestApi("POST", { action: "invite", sessionId, username: normalizedUsername });
      setSentInvites(current => [...new Set([...current, normalizedUsername])]);
      setInviteQuery(""); setInviteSuggestions([]);
      setMessage("Invito inviato a @" + normalizedUsername + ".");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Non è stato possibile inviare l'invito."); }
    finally { setBusy(false); }
  };

  const respondToInvite = async (invite: SoundcheckInvite, accept: boolean) => {
    setBusy(true); setError("");
    try {
      const result = await requestApi("POST", { action: "respondInvite", inviteId: invite.id, accept }) as { sessionId: string };
      await loadInvites();
      if (accept) {
        setSessionId(result.sessionId); setReveal(null);
        await loadState(result.sessionId);
        setMessage("Sei entrato nella lobby di @" + invite.username + ".");
      } else {
        setMessage("Invito rifiutato.");
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Non è stato possibile gestire l'invito."); }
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

  const answerHard = async () => {
    if (!sessionId || !gameState || gameState.participant.answered || !hardAnswer.trim()) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await requestApi("POST", { action: "answerText", sessionId, answer: hardAnswer }) as Reveal & { attempts?: number };
      if (result.status === "TRY_AGAIN") {
        setHardAttempts(result.attempts ?? hardAttempts + 1);
        setMessage("Titolo non corretto. Puoi correggere la risposta e riprovare.");
        return;
      }
      if (result.status === "ALREADY_ANSWERED" || result.status === "TIME_EXPIRED") { await loadState(); return; }
      setHardAnswer(""); setReveal(result);
      if (audioRef.current) { audioRef.current.pause(); setAudioPlaying(false); }
      revealTimer.current = setTimeout(async () => { setReveal(null); await loadState(); }, 2400);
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
    setSentInvites([]); setInviteQuery(""); setInviteSuggestions([]);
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
  const canContinueFromContent = mode === "GUESS_THE_SONG"
    ? configCategories.length > 0 || configGenres.length > 0 || Boolean(config.customCategory) || Boolean(config.playlist) || Boolean(config.artist)
    : selectedArtists.length > 0;
  const hardMode = gameState?.session.config?.difficulty === "Hard";

  return (
    <main className="soundcheck-page">
      <audio ref={audioRef} data-renqd-soundcheck preload="auto" onError={() => { setCanPlayAudio(true); setAudioPlaying(false); }} onTimeUpdate={event => { const audio=event.currentTarget; if(audio.currentTime-playStartRef.current>=30){audio.pause();setAudioPlaying(false);} }} onEnded={() => setAudioPlaying(false)} />
      {view === "HUB" && <>
        <section className="sc-home">
          <div className="sc-home-heading"><div><span className="sc-kicker">RENQD MUSIC</span><h1>Soundcheck<span>.</span></h1><p>La musica la conosci. Adesso dimostralo.</p></div><Link href="/profile/soundcheck" className="sc-library-link"><Medal size={16}/> La tua collezione <ArrowUpRight size={14}/></Link></div>
          <div className="sc-feature"><div className="sc-feature-copy"><span className="sc-feature-tag"><AudioLines size={14}/> ASCOLTA · INDOVINA · VINCI</span><h2>Un brano.<br/><span>Quattro possibilità.</span></h2><p>Riconosci le canzoni dalle anteprime e sfida la tua memoria musicale.</p></div><div className="sc-feature-art" aria-hidden="true"><div className="sc-art-cover"><div/><AudioLines size={52}/><span>SC<br/>01</span></div><div className="sc-equalizer">{[18,34,25,48,30,56,22,42,16,36,52,24,44,18,32,50,27,40,17,34,48,22,38,16].map((h,i)=><i key={i} style={{height:h}}/>)}</div><span className="sc-art-caption">YOUR MUSIC<br/>YOUR MOMENT</span></div></div>
          <div className="sc-section-head"><div><span className="sc-kicker">SCEGLI LA MODALITÀ</span><h2>Come vuoi giocare?</h2></div></div>
          <div className="sc-mode-grid">
            <button type="button" className="sc-mode-card sc-mode-card-guess" onClick={() => openSetup("GUESS_THE_SONG")}>
              <span className="sc-mode-card-top"><span className="sc-mode-icon"><AudioLines size={22}/></span></span>
              <span className="sc-mode-card-art sc-mode-card-art-guess" aria-hidden="true"><span className="sc-mode-orbit sc-mode-orbit-one"/><span className="sc-mode-orbit sc-mode-orbit-two"/><span className="sc-mode-vinyl"><i/><b/></span><span className="sc-mode-card-wave">{[15,28,19,38,24,46,18,33,42,21,35,16,29,44,22,34,17].map((height,index)=><i key={index} style={{height:height+"px"}}/>)}</span></span>
              <span className="sc-mode-card-copy"><strong>Guess the Song</strong><small>Riconosci il brano da pochi secondi di musica. Ogni ascolto è un indizio.</small><span className="sc-mode-card-link">Scopri la modalità <ArrowUpRight size={16}/></span></span>
            </button>
            <button type="button" className="sc-mode-card sc-mode-card-fan" onClick={() => openSetup("TOP_FAN")}>
              <span className="sc-mode-card-top"><span className="sc-mode-icon sc-mode-icon-green"><Crown size={22}/></span></span>
              <span className="sc-mode-card-art sc-mode-card-art-fan" aria-hidden="true"><span className="sc-fan-glow"/><span className="sc-fan-disc"><Crown size={42}/></span><span className="sc-fan-star sc-fan-star-one">✦</span><span className="sc-fan-star sc-fan-star-two">✧</span></span>
              <span className="sc-mode-card-copy"><strong>Top Fan</strong><small>Entra nella discografia dei tuoi artisti e dimostra quanto li conosci davvero.</small><span className="sc-mode-card-link">Scopri la modalità <ArrowUpRight size={16}/></span></span>
            </button>
          </div>
        </section>
        {invites.length > 0 && <section className="sc-invite-inbox">
          <div className="sc-section-head"><div><span className="sc-kicker">LA TUA POSTA MUSICALE</span><h2>Hai un invito.</h2></div><span className="sc-invite-count">{invites.length} {invites.length === 1 ? "NUOVO" : "NUOVI"}</span></div>
          <div className="sc-invite-cards">{invites.map(invite=><article className="sc-invite-card" key={invite.id}>
            <span className="sc-invite-avatar">{invite.displayName.slice(0,1).toUpperCase()}</span>
            <div className="sc-invite-copy"><strong>{invite.displayName}</strong><small>@{invite.username} ti invita a {invite.mode==="TOP_FAN"?"Top Fan":"Guess the Song"} · {invite.participants}/8 player</small></div>
            <div className="sc-invite-actions"><button type="button" disabled={busy} onClick={()=>void respondToInvite(invite,false)}>Rifiuta</button><button type="button" disabled={busy||invite.participants>=8} onClick={()=>void respondToInvite(invite,true)}>Accetta <ArrowRight size={13}/></button></div>
          </article>)}</div>
        </section>}
        <section className="sc-community"><div className="sc-section-head"><div><span className="sc-kicker">LIVE SU RENQD</span><h2>Gioca insieme.</h2></div><button type="button" className="sc-quiet-button" onClick={() => void loadLobbies()} aria-label="Aggiorna lobby"><RefreshCw size={15}/></button></div>
          <div className="sc-community-grid">
            <div className="sc-panel"><div className="sc-panel-head"><div><span className="sc-kicker">MULTIPLAYER</span><h3>Lobby aperte</h3></div><span className="sc-live"><i/> LIVE</span></div>
              {lobbies.length ? <div className="sc-lobby-list">{lobbies.map(lobby => <div className="sc-lobby-row" key={lobby.id}><span className="sc-lobby-icon">{lobby.mode==="TOP_FAN"?<Crown size={16}/>:<Music2 size={16}/>}</span><span className="sc-lobby-info"><strong>{lobby.mode==="TOP_FAN"?"Top Fan":"Guess the Song"}</strong><small>{lobby.owner} · {gameTypeLabel(lobby.gameType)} · {lobby.questionCount} brani</small></span><span className="sc-lobby-count"><Users size={12}/>{lobby.participants}/8</span><button type="button" disabled={busy||lobby.participants>=8} onClick={() => void joinLobby(lobby.id)}>Entra <ArrowUpRight size={13}/></button></div>)}</div>:<div className="sc-empty"><Users size={21}/><strong>Nessuna lobby aperta</strong><p>Avvia una sfida multiplayer e invita gli altri player.</p></div>}
            </div>
            <div className="sc-panel"><div className="sc-panel-head"><div><span className="sc-kicker">I TUOI RISULTATI</span><h3>Badge Top Fan</h3></div><Link href="/profile/soundcheck" className="sc-inline-link">Vedi tutto <ArrowUpRight size={13}/></Link></div>
              {badges.length?<div className="sc-badge-list">{badges.slice(0,4).map(badge=><div className="sc-badge-row" key={badge.artistId}><span><Crown size={15}/></span><div><strong>{badge.artistName}</strong><small>{badgeLabel(badge.tier)} · {formatScore(badge.score)}%</small></div><ArrowUpRight size={13}/></div>)}</div>:<div className="sc-empty"><Medal size={21}/><strong>La collezione inizia qui</strong><p>Completa una partita Top Fan per conquistare il tuo primo badge.</p><button type="button" onClick={() => openSetup("TOP_FAN")}>Scopri Top Fan <ArrowRight size={13}/></button></div>}
            </div>
          </div>
        </section>
        {challenges.length>0&&<section className="sc-saved"><div className="sc-section-head"><div><span className="sc-kicker">LA TUA LIBRERIA</span><h2>Sfide salvate</h2></div></div><div className="sc-saved-list">{challenges.map(challenge=><button key={challenge.id} type="button" onClick={()=>{setMode(challenge.mode);setConfig({...DEFAULT_CONFIG,...challenge.config});setWizardStep(1);setView("SETUP");}}><span>{challenge.mode==="TOP_FAN"?<Crown size={16}/>:<ListMusic size={16}/>}</span><strong>{challenge.name}</strong><small>{challenge.mode==="TOP_FAN"?"Top Fan":"Guess the Song"}</small><ArrowUpRight size={15}/></button>)}</div></section>}
      </>}
      {view === "SETUP" && <>
        <section className="sc-subpage-heading"><button type="button" className="sc-back" onClick={()=>setView("HUB")}><ArrowLeft size={14}/> Soundcheck</button><span className="sc-kicker">NUOVA PARTITA · {mode==="TOP_FAN"?"TOP FAN":"GUESS THE SONG"}</span><h1>{mode==="TOP_FAN"?"La tua fan era.":"Scegli il tuo sound."}</h1><p>{mode==="TOP_FAN"?"Seleziona gli artisti e dimostra quanto conosci la loro discografia.":"Crea il mix perfetto e metti alla prova il tuo orecchio."}</p></section>
        <section className="sc-wizard-progress" aria-label="Avanzamento configurazione"><div className="sc-wizard-progress-label"><span>CONFIGURAZIONE PARTITA</span><strong>PASSAGGIO {wizardStep} / 4</strong></div><div className="sc-wizard-progress-track">{[1,2,3,4].map(step=><i key={step} className={wizardStep>=step?"is-done":""}/>)}</div><div className="sc-wizard-step-names"><span className={wizardStep===1?"is-current":""}>Modalità</span><span className={wizardStep===2?"is-current":""}>Contenuti</span><span className={wizardStep===3?"is-current":""}>Durata</span><span className={wizardStep===4?"is-current":""}>Regole</span></div></section>
        <section className="sc-setup-layout" data-wizard-step={wizardStep}><div className="sc-setup-main">
          {wizardStep===2&&(          mode==="GUESS_THE_SONG"?<>
            <div className="sc-panel sc-config"><div className="sc-panel-head"><div><span className="sc-kicker">01 / SELEZIONE</span><h3>Il tuo mix</h3></div><span className="sc-muted-count">{configCategories.length} selezionate</span></div><div className="sc-chip-grid">{CATEGORIES.map(category=><button key={category} type="button" className={configCategories.includes(category)?"is-selected":""} onClick={()=>setField("categories",toggleValue(configCategories,category))}>{category}{configCategories.includes(category)&&<Check size={12}/>}</button>)}</div><div className="sc-field-grid"><label className="sc-field"><span>CATEGORIA PERSONALIZZATA</span><input value={String(config.customCategory??"")} onChange={event=>setField("customCategory",event.target.value)} placeholder="Es. Colonne sonore anni 2000"/></label><label className="sc-field"><span>PLAYLIST / TEMA</span><input value={String(config.playlist??"")} onChange={event=>setField("playlist",event.target.value)} placeholder="Es. Le hit del mio viaggio"/></label></div></div>
            <div className="sc-panel sc-config"><div className="sc-panel-head"><div><span className="sc-kicker">02 / FILTRI</span><h3>Affina la selezione</h3></div></div><label className="sc-field"><span>ARTISTA</span><input value={String(config.artist??"")} onChange={event=>setField("artist",event.target.value)} placeholder="Qualsiasi artista"/></label><div className="sc-field-block"><span className="sc-field-label">GENERI</span><div className="sc-chip-grid sc-chip-grid-compact">{GENRES.map(genre=><button key={genre} type="button" className={configGenres.includes(genre)?"is-selected":""} onClick={()=>setField("genres",toggleValue(configGenres,genre))}>{genre}</button>)}</div></div><div className="sc-field-block"><span className="sc-field-label">LINGUE</span><div className="sc-chip-grid sc-chip-grid-compact">{LANGUAGES.map(language=><button key={language} type="button" className={configLanguages.includes(language)?"is-selected":""} onClick={()=>setField("languages",toggleValue(configLanguages,language))}>{language}</button>)}</div></div></div>
          </>:<div className="sc-panel sc-config"><div className="sc-panel-head"><div><span className="sc-kicker">01 / ARTISTI</span><h3>Chi conosci a memoria?</h3></div></div><label className="sc-field"><span>CERCA NEL CATALOGO</span><div className="sc-search"><Music2 size={16}/><input value={artistQuery} onChange={event=>{setArtistQuery(event.target.value);setArtistSearchBusy(event.target.value.trim().length>=2);if(event.target.value.trim().length<2)setArtistSuggestions([]);}} placeholder="Nome artista o gruppo..." autoComplete="off"/>{artistSearchBusy&&<LoaderCircle size={15} className="sc-spin"/>}</div></label><div className="sc-discovery-actions"><button type="button" onClick={async()=>{setArtistSearchBusy(true);try{const list=await requestApi("GET",{action:"popularArtists"}) as Array<{id:string;name:string;genre:string}>;setArtistSuggestions(list??[]);}catch{setError("Non riesco a caricare gli artisti popolari.");}finally{setArtistSearchBusy(false);}}}><Sparkles size={13}/> Artisti popolari</button><button type="button" onClick={async()=>{setArtistSearchBusy(true);try{const list=await requestApi("GET",{action:"popularArtists"}) as Array<{id:string;name:string;genre:string}>;if(list?.length){const chosen=list[Math.floor(Math.random()*list.length)];setField("artists",[...new Set([...selectedArtists,chosen.name])]);}}catch{setError("Non riesco a selezionare un artista casuale.");}finally{setArtistSearchBusy(false);}}}><Shuffle size={13}/> Sorprendimi</button></div>{artistSuggestions.length>0&&<div className="sc-suggestion-list">{artistSuggestions.map(artist=><button type="button" key={artist.id} onClick={()=>{setField("artists",[...new Set([...selectedArtists,artist.name])]);setArtistQuery("");setArtistSuggestions([]);}}><span><strong>{artist.name}</strong><small>{artist.genre}</small></span><Plus size={15}/></button>)}</div>}{selectedArtists.length>0&&<div className="sc-selected-artists"><span className="sc-field-label">I TUOI ARTISTI</span><div>{selectedArtists.map(artist=><button type="button" key={artist} onClick={()=>setField("artists",selectedArtists.filter(item=>item!==artist))}>{artist}<X size={12}/></button>)}</div></div>}<label className="sc-switch"><span><strong>Includi featuring e collaborazioni</strong><small>Conta anche i brani in cui l&apos;artista è ospite o co-interprete.</small></span><input type="checkbox" checked={config.includeFeaturing!==false} onChange={event=>setField("includeFeaturing",event.target.checked)}/></label><div className="sc-info"><Disc3 size={16}/><span><strong>Discografia disponibile</strong><small>Catalogo Renqd · Live, remix e versioni alternative restano distinte quando identificate separatamente.</small></span></div></div>)}
          {(wizardStep===1||wizardStep===3)&&<div className="sc-panel sc-config"><div className="sc-panel-head"><div><span className="sc-kicker">{wizardStep===1?"01 / MODALITÀ E DIFFICOLTÀ":"03 / DURATA"}</span><h3>{wizardStep===1?"Scegli il livello":"Definisci la durata"}</h3></div></div>{wizardStep===1&&<div className="sc-setting"><span><strong>Difficoltà</strong><small>{mode==="TOP_FAN"?"Random assegna un livello diverso a ogni brano.":"Scegli il livello della selezione."}</small></span><div className="sc-segmented">{(mode==="TOP_FAN"?["Easy","Medium","Hard","Random"]:["Easy","Medium","Hard"]).map(item=><button key={item} type="button" className={config.difficulty===item?"is-selected":""} onClick={()=>{setField("difficulty",item);if(mode==="GUESS_THE_SONG"){setField("timerEnabled",item!=="Easy");setField("timerSeconds",item==="Hard"?12:20);}}}>{item}</button>)}</div></div>}
            {wizardStep===3&&<><label className="sc-range"><span><strong>Numero di domande</strong><b>{Number(config.questionCount??10)} brani</b></span><input type="range" min="5" max="50" step="1" value={Number(config.questionCount??10)} onChange={event=>setField("questionCount",Number(event.target.value))}/><small>Da 5 a 50 · 10 consigliate</small></label>
            {mode==="GUESS_THE_SONG"?<><label className="sc-switch"><span><strong>Timer attivo</strong><small>Personalizza il tempo per ogni risposta.</small></span><input type="checkbox" checked={config.timerEnabled!==false} onChange={event=>setField("timerEnabled",event.target.checked)}/></label>{config.timerEnabled!==false&&<label className="sc-range"><span><strong>Tempo per domanda</strong><b>{Number(config.timerSeconds??20)} secondi</b></span><input type="range" min="5" max="60" step="1" value={Number(config.timerSeconds??20)} onChange={event=>setField("timerSeconds",Number(event.target.value))}/></label>}</>:<div className="sc-info"><Clock3 size={15}/><span>Easy senza timer · Medium e Hard con 20 secondi · Random assegna il tempo in base alla difficoltà.</span></div>}
            <div className="sc-info"><Headphones size={15}/><span>Anteprima fino a 30 secondi, se fornita dal catalogo.</span></div></>}
          </div>}
        </div><aside className="sc-setup-aside">
          {wizardStep===1&&<div className="sc-panel"><div className="sc-panel-head"><div><span className="sc-kicker">FORMATO</span><h3>Con chi giochi?</h3></div></div><div className="sc-game-types">{(["SOLO","BATTLE_ROYALE","PARALLEL_PLAY"] as GameType[]).map(type=><button type="button" key={type} className={gameType===type?"is-selected":""} onClick={()=>setGameType(type)}><span className="sc-radio"/><span><strong>{gameTypeLabel(type)}</strong><small>{type==="SOLO"?"Una sfida tutta tua.":type==="BATTLE_ROYALE"?"Una domanda condivisa, il primo a indovinare conquista il punto.":"Stesse domande, ognuno con il proprio ritmo."}</small></span></button>)}</div>{gameType!=="SOLO"&&<div className="sc-info"><Users size={15}/><span>Lobby interna a Renqd · fino a 8 account approvati.</span></div>}</div>}
          {wizardStep===4&&<div className="sc-panel"><div className="sc-panel-head"><div><span className="sc-kicker">RIEPILOGO</span><h3>La tua partita</h3></div></div><div className="sc-summary-grid"><div><small>MODALITÀ</small><strong>{mode==="TOP_FAN"?"Top Fan":"Guess the Song"}</strong></div><div><small>FORMATO</small><strong>{gameTypeLabel(gameType)}</strong></div><div><small>DIFFICOLTÀ</small><strong>{String(config.difficulty??"Medium")}</strong></div><div><small>DOMANDE</small><strong>{Number(config.questionCount??10)} brani</strong></div><div className="sc-summary-wide"><small>CONTENUTI</small><strong>{mode==="TOP_FAN"?selectedArtists.join(", ")||"Nessun artista selezionato":configCategories.join(", ")||"Mix personalizzato"}</strong></div></div></div>}
          {wizardStep===4&&<div className="sc-panel"><div className="sc-panel-head"><div><span className="sc-kicker">PUNTEGGIO</span><h3>Regole della sfida</h3></div></div><div className="sc-scoring">{[["speedBonus","Bonus velocità","Fino a +0,50 in base al tempo residuo."],["comboMultipliers","Combo progressive","Da ×1,25 fino a ×2 per le serie corrette."],["wrongPenalty","Penalità errore","−0,25 punti per risposta sbagliata."],["skipPenalty","Penalità skip","−0,50 punti per brano saltato."]].map(([key,title,description])=><label key={key}><span><strong>{title}</strong><small>{description}</small></span><input type="checkbox" checked={config[key]!==false} onChange={event=>setField(key,event.target.checked)}/></label>)}</div><p className="sc-footnote">1 punto base per risposta corretta. Errori e skip azzerano la combo.</p></div>}
          {wizardStep===4&&<div className="sc-panel sc-launch"><span className="sc-kicker">PRONTO A PARTIRE?</span><label className="sc-field"><span>NOME SFIDA SALVATA</span><input value={challengeName} onChange={event=>setChallengeName(event.target.value)} placeholder="Es. Pop senza errori"/></label><button type="button" className="sc-secondary" onClick={()=>void saveChallenge()} disabled={busy}><Save size={14}/> Salva configurazione</button><button type="button" className="sc-primary sc-launch-button" onClick={()=>void createGame()} disabled={busy}>{busy?<LoaderCircle size={15} className="sc-spin"/>:<Play size={15} fill="currentColor"/>}<span>{busy?"Preparazione...":gameType==="SOLO"?"Inizia la partita":"Crea la lobby"}</span><ArrowRight size={15}/></button></div>}
        </aside></section>
        <div className="sc-wizard-nav"><button type="button" className="sc-secondary" onClick={()=>wizardStep===1?setView("HUB"):setWizardStep(step=>step-1)}><ArrowLeft size={14}/> {wizardStep===1?"Annulla":"Indietro"}</button><div><small>PASSAGGIO {wizardStep} DI 4</small>{wizardStep<4&&<button type="button" className="sc-primary" onClick={()=>{if(wizardStep===2&&!canContinueFromContent){setError("Seleziona almeno un contenuto per proseguire.");return;}setError("");setWizardStep(step=>Math.min(4,step+1));window.scrollTo({top:0,behavior:"smooth"});}} disabled={wizardStep===2&&!canContinueFromContent}>Continua <ArrowRight size={15}/></button>}</div></div>
      </>}
      {view === "LOBBY" && gameState && <>
        <section className="sc-subpage-heading"><button type="button" className="sc-back" onClick={()=>void exitGame()}><X size={14}/> Esci dalla lobby</button><span className="sc-kicker">MULTIPLAYER · IN ATTESA</span><h1>La squadra è pronta?</h1><p>{gameState.session.mode==="TOP_FAN"?"Top Fan":"Guess the Song"} · {gameTypeLabel(gameState.session.gameType)} · {gameState.session.totalQuestions} domande</p></section>
        <section className="sc-lobby-page"><div className="sc-panel"><div className="sc-panel-head"><div><span className="sc-kicker">PARTECIPANTI</span><h3>{gameState.participants.length} <small>/ 8 player</small></h3></div><span className="sc-live"><i/> IN ATTESA</span></div>          {gameState.session.ownerId===currentUserId&&<div className="sc-invite-panel">
            <div className="sc-invite-panel-heading"><span><Users size={16}/></span><div><strong>Invita i tuoi amici</strong><small>Cerca un account Renqd tramite username.</small></div></div>
            <label className="sc-field"><span>USERNAME</span><div className="sc-search"><span className="sc-at">@</span><input value={inviteQuery} onChange={event=>{const value=event.target.value;setInviteQuery(value);setInviteSuggestions([]);if(value.trim().replace(/^@/,"").length<2){setInviteSearchBusy(false);}else setInviteSearchBusy(true);}} placeholder="Cerca un utente..." autoComplete="off" spellCheck={false}/>{inviteSearchBusy&&<LoaderCircle size={14} className="sc-spin"/>}</div></label>
            {inviteQuery.trim().replace(/^@/,"").length>=2&&<button type="button" className="sc-invite-direct" disabled={busy||sentInvites.includes(inviteQuery.trim().replace(/^@/,""))} onClick={()=>void inviteUser(inviteQuery.trim().replace(/^@/,""))}><Plus size={14}/><span>Invita direttamente <strong>@{inviteQuery.trim().replace(/^@/,"")}</strong></span><ArrowRight size={14}/></button>}
            {inviteSuggestions.length>0&&<div className="sc-invite-results">{inviteSuggestions.map(user=><button type="button" key={user.user_id} disabled={busy||sentInvites.includes(user.username)} onClick={()=>void inviteUser(user.username)}>
              <span className="sc-invite-result-avatar">{user.avatar_url?<img src={user.avatar_url} alt=""/>:user.display_name.slice(0,1).toUpperCase()}</span><span><strong>{user.display_name}</strong><small>@{user.username}</small></span><b>{sentInvites.includes(user.username)?"Inviato":<><Plus size={14}/> Invita</>}</b>
            </button>)}</div>}
            {inviteQuery.trim().length>=2&&!inviteSearchBusy&&inviteSuggestions.length===0&&<p className="sc-invite-empty">Nessun utente trovato con questo username.</p>}
            {sentInvites.length>0&&<div className="sc-sent-invites"><span>INVITI INVIATI</span>{sentInvites.map(name=><small key={name}><Check size={11}/> @{name}</small>)}</div>}
          </div>}
          <div className="sc-participants">{gameState.participants.map(player=><div className="sc-player" key={player.userId}><span>{player.displayName.slice(0,1).toUpperCase()}</span><strong>{player.displayName}</strong>{player.userId===currentUserId&&<small>Tu</small>}{player.userId===gameState.session.ownerId&&<Crown size={14}/>}</div>)}</div>

          <p className="sc-footnote">Lobby privata tra account approvati Renqd. Servono almeno due giocatori per iniziare.</p>{gameState.session.ownerId===currentUserId?<button type="button" className="sc-primary sc-full" disabled={busy||gameState.participants.length<2} onClick={()=>void startLobby()}><Play size={15} fill="currentColor"/> Avvia la partita <ArrowRight size={15}/></button>:<div className="sc-wait"><LoaderCircle size={16} className="sc-spin"/> In attesa che l&apos;organizzatore avvii la partita.</div>}</div></section>
      </>}
      {view === "GAME" && gameState && <>
        <section className="sc-game-top"><button type="button" className="sc-back" onClick={()=>void exitGame()}><X size={14}/> Esci</button><div><span className="sc-kicker">{gameState.session.mode==="TOP_FAN"?"TOP FAN":"GUESS THE SONG"}</span><small>{gameTypeLabel(gameState.session.gameType)}</small></div><span className="sc-game-points"><Trophy size={15}/>{formatScore(gameState.participant.score)} pt</span></section>
        <section className="sc-game-layout"><div className="sc-game-main">
          <div className="sc-question-meta"><span>DOMANDA {Math.min(gameState.session.currentQuestion+1,gameState.session.totalQuestions)} / {gameState.session.totalQuestions}</span><span>{gameState.question?.difficulty??"—"}</span></div><div className="sc-progress"><i style={{width:Math.min(100,(gameState.session.currentQuestion/gameState.session.totalQuestions)*100)+"%"}}/></div>
          <div className="sc-player-card"><div className="sc-album-art">{reveal?.reveal.artworkUrl?<img src={reveal.reveal.artworkUrl} alt="Copertina del brano"/>:<AudioLines size={40}/>}</div><div className="sc-player-copy"><span className="sc-kicker">{reveal?"RISPOSTA":"IN RIPRODUZIONE"}</span><h1>{reveal?reveal.reveal.title:"Che canzone è?"}</h1><p>{reveal?reveal.reveal.artistName:hardMode?"Ascolta l'anteprima e scrivi il titolo del brano.":"Ascolta l'anteprima e scegli tra le quattro opzioni."}</p><div className="sc-player-controls"><button type="button" onClick={()=>void replay()}><RefreshCw size={14}/>{audioPlaying?"In riproduzione":"Riascolta"}</button>{canPlayAudio&&<button type="button" onClick={()=>void replay()}><Play size={14}/>Riproduci</button>}<span><Headphones size={13}/> Anteprima max 30″</span></div></div></div>
          {gameState.question?.timerSeconds?<div className="sc-timer"><div><span className="sc-kicker">TEMPO RIMANENTE</span><strong className={gameState.secondsRemaining<=5?"is-urgent":""}>{Math.ceil(gameState.secondsRemaining)}<small>s</small></strong></div><div className="sc-timer-track"><i style={{width:Math.max(0,Math.min(100,gameState.secondsRemaining/gameState.question.timerSeconds*100))+"%"}}/></div></div>:<div className="sc-info"><AudioLines size={14}/><span>Nessun limite di tempo: prenditi il tuo tempo.</span></div>}
          {hardMode?<><div className="sc-answer-heading"><span className="sc-kicker">SCRIVI IL TITOLO</span><small>Nessun aiuto, nessuna opzione.</small></div>{!reveal&&<form className="sc-hard-answer" onSubmit={event=>{event.preventDefault();void answerHard();}}><input value={hardAnswer} onChange={event=>setHardAnswer(event.target.value)} placeholder="Digita il titolo del brano…" autoComplete="off" disabled={busy||gameState.participant.answered||gameState.session.status!=="ACTIVE"}/><button type="submit" className="sc-primary" disabled={busy||!hardAnswer.trim()||gameState.participant.answered||gameState.session.status!=="ACTIVE"}>{busy?<LoaderCircle size={15} className="sc-spin"/>:"Conferma"}<ArrowRight size={15}/></button></form>}{!reveal&&hardAttempts>0&&<p className="sc-hard-attempt-note">Tentativi errati: {hardAttempts}. Puoi ancora correggere il titolo; la risposta finale avrà una penalità del 25%.</p>}</>:<><div className="sc-answer-heading"><span className="sc-kicker">SCEGLI LA RISPOSTA</span><small>Una sola è corretta</small></div><div className="sc-answer-grid">{(reveal?.reveal.choices??gameState.question?.choices??[]).map((choice,index)=>{const isCorrect=reveal?.correctChoiceId===choice.id;const isSelectedWrong=reveal&&!reveal.correct&&choice.id===reveal.selectedChoiceId;return <button type="button" key={choice.id} disabled={busy||Boolean(reveal)||gameState.participant.answered||gameState.session.status!=="ACTIVE"} className={reveal&&isCorrect?"is-correct":isSelectedWrong?"is-wrong":""} onClick={()=>void answer(choice.id)}><span className="sc-answer-letter">{String.fromCharCode(65+index)}</span><span className="sc-answer-copy"><strong>{choice.title}</strong><small>{choice.artist}</small></span>{reveal&&isCorrect?<Check size={17}/>:<ArrowUpRight size={15}/>}</button>;})}</div></>}
          {reveal&&<div className={"sc-feedback "+(reveal.correct?"is-correct":"is-wrong")}><span>{reveal.correct?<Check size={19}/>:<X size={19}/>}</span><div><strong>{reveal.correct?"Esatto!":reveal.status==="SKIPPED"?"Brano saltato":"Non è questa."}</strong><small>{formatScore(reveal.points)} punti · {reveal.reveal.title} — {reveal.reveal.artistName}</small></div></div>}
          {!reveal&&gameState.participant.answered&&gameState.session.gameType==="BATTLE_ROYALE"&&<div className="sc-wait"><LoaderCircle size={16} className="sc-spin"/> Hai già risposto. Gli altri giocatori possono ancora tentare.</div>}
          {!reveal&&!gameState.participant.answered&&<button type="button" className="sc-skip" disabled={busy} onClick={()=>void skip()}><SkipForward size={14}/> Salta questo brano <small>−0,50 se la penalità è attiva</small></button>}
        </div><aside className="sc-game-aside"><div className="sc-panel"><span className="sc-kicker">LA TUA PARTITA</span><h3>Il tuo andamento</h3><div className="sc-stats">{[[formatScore(gameState.participant.score),"Punti"],[String(gameState.participant.correct),"Corrette"],[String(gameState.participant.wrong),"Errori"],[String(gameState.participant.skipped),"Skip"]].map(([value,label])=><div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div>{gameState.session.mode==="TOP_FAN"&&<div className="sc-fan-score"><span>FASCIA PROVVISORIA</span><strong>{badgeLabel(gameState.participant.tier)}</strong><small>Calcolata su questa partita</small></div>}<div className="sc-stat-line"><span>Combo attuale</span><strong>×{gameState.participant.combo}</strong></div><div className="sc-stat-line"><span>Miglior combo</span><strong>×{gameState.participant.bestCombo}</strong></div></div>
          <div className="sc-panel"><div className="sc-panel-head"><div><span className="sc-kicker">LIVE</span><h3>Classifica</h3></div><Users size={16}/></div>{sortedParticipants.map(player=>{const rank=sortedParticipants.findIndex(item=>Number(item.score)===Number(player.score))+1;return <div className="sc-rank-row" key={player.userId}><span>{String(rank).padStart(2,"0")}</span><strong>{player.displayName}{player.userId===currentUserId?" · Tu":""}</strong><b>{formatScore(player.score)}</b></div>;})}<p className="sc-footnote">I punteggi pari condividono la stessa posizione.</p></div></aside></section>
      </>}
      {view === "RESULT" && gameState && <>
        <section className="sc-result"><span className="sc-kicker">SOUNDCHECK · RISULTATO FINALE</span><div className="sc-result-icon"><Trophy size={28}/></div><h1>Hai lasciato il segno.</h1><p>La tua partita è finita. Ecco come è andata.</p>
          {gameState.session.mode==="TOP_FAN"&&<div className="sc-final-fan-score"><strong>{badgeLabel(gameState.participant.tier)}</strong><p>Classificazione simbolica calcolata esclusivamente sulle statistiche di questa partita.</p></div>}
          <div className="sc-result-metrics"><div><strong>{formatScore(gameState.participant.score)}</strong><small>Punteggio totale</small></div><div><strong>{gameState.participant.correct}</strong><small>Risposte corrette</small></div><div><strong>{gameState.participant.bestCombo}</strong><small>Miglior combo</small></div></div>
          <div className="sc-panel sc-final-ranking"><div className="sc-panel-head"><div><span className="sc-kicker">RISULTATI</span><h3>Classifica finale</h3></div><Trophy size={17}/></div>{sortedParticipants.map(player=>{const rank=sortedParticipants.findIndex(item=>Number(item.score)===Number(player.score))+1;return <div className="sc-rank-row" key={player.userId}><span>{String(rank).padStart(2,"0")}</span><strong>{player.displayName}{player.userId===currentUserId?" · Tu":""}</strong><b>{formatScore(player.score)} pt</b></div>;})}<p className="sc-footnote">I punteggi pari sono classificati ex aequo.</p></div>
          <div className="sc-result-actions"><Link href="/profile/soundcheck" className="sc-secondary"><Crown size={15}/> La mia collezione</Link><button type="button" className="sc-primary" onClick={()=>{setSessionId("");setGameState(null);setView("HUB");void loadBadges();void loadLobbies();}}>Torna a Soundcheck <ArrowRight size={15}/></button></div>
        </section>
      </>}
      {error&&<div className="sc-toast sc-toast-error" role="alert">{error}<button type="button" onClick={()=>setError("")}><X size={13}/></button></div>}
      {message&&<div className="sc-toast" role="status">{message}<button type="button" onClick={()=>setMessage("")}><X size={13}/></button></div>}
      {busy&&view!=="SETUP"&&<span className="sc-connection"><LoaderCircle size={13} className="sc-spin"/> Connessione</span>}
      <footer className="sc-footer"><span>RENQD / SOUND CHECK</span><span>THE MUSIC IS YOURS.</span></footer>
    </main>
  );
}
