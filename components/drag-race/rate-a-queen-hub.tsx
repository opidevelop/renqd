"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Brain, Check, ChevronDown, ChevronUp, CircleDot, Crown, Layers3, LoaderCircle, Scale, Search, Swords, Timer, Trash2, Zap } from "lucide-react";
import { FranchiseBanner } from "@/components/franchise-banner";
import { FranchisePicker } from "@/components/drag-race/franchise-picker";
import { SeasonPicker } from "@/components/drag-race/season-picker";

type Franchise = { code: string; name: string; region?: string; flag?: string; usage_count?: number };
type Season = { id: string; franchise_code: string; season_number: number; name: string; year: number | null };
type Queen = { id: string; name: string; aliases: string[]; image_url: string | null };
type Participation = { id: string; queen_id: string; season_id: string; image_url: string | null };
type Mode = "renq" | "battle" | "speed" | "grade";
type CastEntry = { key: string; queenId: string; seasonId: string | null; name: string; imageUrl: string; seasonLabel: string; franchiseName: string; franchiseCode: string; manual?: boolean };

const modeOptions = [
  { value: "renq" as const, label: "Renq", description: "Ordina tutte le Queen come preferisci.", icon: Layers3, tone: "lavender" },
  { value: "battle" as const, label: "Battle Renq", description: "Costruisci la classifica attraverso confronti a coppie.", icon: Swords, tone: "peach" },
  { value: "speed" as const, label: "Speed Renq", description: "Crea la classifica contro il tempo.", icon: Timer, tone: "mint" },
  { value: "grade" as const, label: "Grade", description: "Assegna un voto da 0 a 10 a ogni Queen.", icon: CircleDot, tone: "grade" },
];
const steps = ["Stagioni", "Cast", "Modalità"];

export function RateAQueenHub({ franchises, seasons, queens, participations }: {
  franchises: Franchise[];
  seasons: Season[];
  queens: Queen[];
  participations: Participation[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [selectedFranchises, setSelectedFranchises] = useState<string[]>([]);
  const [selectedSeasonIds, setSelectedSeasonIds] = useState<string[]>([]);
  const [cast, setCast] = useState<CastEntry[]>([]);
  const [mode, setMode] = useState<Mode>("renq");
  const [battleDepth, setBattleDepth] = useState<"quick" | "standard" | "deep">("standard");
  const [participation, setParticipation] = useState<"solo" | "collaborative" | "competitive">("solo");
  const [collaborators, setCollaborators] = useState(2);
  const [sessionDurationMinutes, setSessionDurationMinutes] = useState(60);
  const [title, setTitle] = useState("");
  const [titleEdited, setTitleEdited] = useState(false);
  const [visibility, setVisibility] = useState<"live" | "reveal">("live");
  const [access, setAccess] = useState<"public" | "private">("public");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const franchiseMap = useMemo(() => new Map(franchises.map((item) => [item.code, item])), [franchises]);
  const seasonMap = useMemo(() => new Map(seasons.map((item) => [item.id, item])), [seasons]);
  const queenMap = useMemo(() => new Map(queens.map((item) => [item.id, item])), [queens]);
  const selectedFranchiseRows = useMemo(() => franchises.filter((item) => selectedFranchises.includes(item.code)), [franchises, selectedFranchises]);
  const visibleSeasons = useMemo(() => seasons.filter((item) => selectedFranchises.includes(item.franchise_code)), [seasons, selectedFranchises]);
  const selectedSeasonRows = useMemo(() => selectedSeasonIds.map((id) => seasonMap.get(id)).filter((item): item is Season => Boolean(item)), [selectedSeasonIds, seasonMap]);
  const seasonLabel = useCallback((season: Season) => {
    const franchise = franchiseMap.get(season.franchise_code);
    const suffix = season.name.split("·").map((part) => part.trim()).filter(Boolean).pop() ?? ("Season " + season.season_number);
    return (franchise?.name ?? "Drag Race") + " · " + suffix;
  }, [franchiseMap]);

  const buildCastForSeasons = useCallback((seasonIds: string[]) => participations.flatMap((participation) => {
    if (!seasonIds.includes(participation.season_id)) return [];
    const queen = queenMap.get(participation.queen_id);
    const season = seasonMap.get(participation.season_id);
    if (!queen || !season) return [];
    const franchise = franchiseMap.get(season.franchise_code);
    return [{
      key: participation.queen_id + ":" + participation.season_id,
      queenId: queen.id,
      seasonId: season.id,
      name: queen.name,
      imageUrl: participation.image_url ?? queen.image_url ?? ("/api/drag-race/queen-image?id=" + encodeURIComponent(queen.id)),
      seasonLabel: seasonLabel(season),
      franchiseName: franchise?.name ?? "Drag Race",
      franchiseCode: season.franchise_code,
    }];
  }).sort((a, b) => a.name.localeCompare(b.name, "it", { sensitivity: "base" }) || a.seasonLabel.localeCompare(b.seasonLabel, "it", { sensitivity: "base" })), [participations, queenMap, seasonMap, franchiseMap, seasonLabel]);
  const baseCast = useMemo(() => buildCastForSeasons(selectedSeasonIds), [buildCastForSeasons, selectedSeasonIds]);
  const battlePairCount = cast.length < 2 ? 0 : battleDepth === "quick" ? cast.length - 1 : battleDepth === "deep" ? cast.length * (cast.length - 1) / 2 : Math.min(cast.length * (cast.length - 1) / 2, cast.length * 2);

  function updateGeneratedTitle(ids: string[]) {
    if (titleEdited) return;
    const labels = ids.map((id) => seasonMap.get(id)).filter((item): item is Season => Boolean(item)).map(seasonLabel);
    if (labels.length) setTitle(("Rate-A-Queen · " + labels.join(" + ")).slice(0, 80));
  }

  const availableToRestore = useMemo(() => {
    const current = new Set(cast.map((item) => item.key));
    const term = search.trim().toLocaleLowerCase("it");
    return baseCast.filter((item) => !current.has(item.key) && (!term || (item.name + " " + item.seasonLabel).toLocaleLowerCase("it").includes(term))).slice(0, 8);
  }, [baseCast, cast, search]);
  const availableToAdd = useMemo(() => {
    const current = new Set(cast.map((item) => item.queenId));
    const term = search.trim().toLocaleLowerCase("it");
    return queens.filter((item) => !current.has(item.id) && (!term || (item.name + " " + item.aliases.join(" ")).toLocaleLowerCase("it").includes(term))).slice(0, 8);
  }, [queens, cast, search]);

  function changeFranchises(next: string[]) {
    setSelectedFranchises(next);
    const allowed = new Set(next);
    const nextSeasonIds = selectedSeasonIds.filter((id) => {
      const season = seasonMap.get(id);
      return Boolean(season && allowed.has(season.franchise_code));
    });
    setSelectedSeasonIds(nextSeasonIds);
    setCast((current) => {
      const currentByKey = new Map(current.map((item) => [item.key, item]));
      const manual = current.filter((item) => item.manual);
      return [...buildCastForSeasons(nextSeasonIds).map((item) => currentByKey.get(item.key) ?? item), ...manual];
    });
    updateGeneratedTitle(nextSeasonIds);
  }

  function changeSeasons(next: string[]) {
    setSelectedSeasonIds(next);
    setCast((current) => {
      const currentByKey = new Map(current.map((item) => [item.key, item]));
      const manual = current.filter((item) => item.manual);
      return [...buildCastForSeasons(next).map((item) => currentByKey.get(item.key) ?? item), ...manual];
    });
    updateGeneratedTitle(next);
  }

  function addManualQueen(queen: Queen) {
    setCast((current) => [...current, {
      key: "manual:" + queen.id,
      queenId: queen.id,
      seasonId: null,
      name: queen.name,
      imageUrl: queen.image_url ?? ("/api/drag-race/queen-image?id=" + encodeURIComponent(queen.id)),
      seasonLabel: "Aggiunta manualmente",
      franchiseName: "",
      franchiseCode: "",
      manual: true,
    }]);
  }

  function moveCastItem(index: number, direction: -1 | 1) {
    setCast((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function nextStep() {
    setNotice("");
    if (step === 1 && (!selectedSeasonIds.length || !selectedFranchises.length)) {
      setNotice("Seleziona almeno un franchise e una stagione per continuare.");
      return;
    }
    if (step === 2 && cast.length === 0) {
      setNotice("Il cast è vuoto. Aggiungi almeno una Queen per continuare.");
      return;
    }
    setStep((current) => Math.min(3, current + 1));
  }

  async function createRenq() {
    if (busy) return;
    if (!title.trim() || cast.length === 0 || selectedSeasonIds.length === 0) {
      setNotice("Completa il titolo e verifica che ci siano stagioni e Queen selezionate.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/drag-race/rate-a-queen/create-ranking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          mode,
          battleDepth,
          seasonIds: selectedSeasonIds,
          cast: cast.map((item) => ({ queenId: item.queenId, seasonId: item.seasonId, manual: Boolean(item.manual) })),
          visibility,
          access,
          participation,
          collaborators,
          sessionDurationMinutes,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Non è stato possibile creare il Renq.");
      router.push(participation === "solo" ? "/renq/" + (result.slug || result.id) : "/multiplayer/" + result.id);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Creazione non riuscita.");
      setBusy(false);
    }
  }

  return (
    <main className="drag-race-page rate-a-queen-page">
      <Link href="/drag-race" className="drag-back"><ArrowLeft size={16} /> Drag Race</Link>
      <FranchiseBanner
        bannerId="drag-race-rate-a-queen"
        theme="drag"
        background="/images/banners/drag-race/dragrace_3.webp"
        title={<>Rate-A-<em>Queen.</em></>}
        description="Unisci i cast delle tue stagioni preferite e crea una classifica con le tue Queen."
        characters={[{ src: "/images/banners/drag-race/queens/valeria-in-mermaid-couture.webp" }, { src: "/images/banners/drag-race/queens/elektra.webp" }]}
      />
      <section className="rate-a-queen-workspace">
        <div className="rate-a-queen-heading">
          <span>DRAG RACE · RATE-A-QUEEN</span>
          <h2>La tua herstory, <em>la tua classifica.</em></h2>
          <p>Seleziona uno o più franchise, costruisci il cast e scegli il modo in cui vuoi creare il tuo Renq.</p>
        </div>
        <div className="rate-a-queen-progress" aria-label="Avanzamento">
          {steps.map((label, index) => <div key={label} className={index + 1 === step ? "is-current" : index + 1 < step ? "is-done" : ""}>
            <span>{index + 1 < step ? <Check size={14} /> : String(index + 1).padStart(2, "0")}</span><strong>{label}</strong>
          </div>)}
        </div>

        {step === 1 && <section className="rate-a-queen-step">
          <div className="rate-a-queen-step-heading"><span>01 — STAGIONI</span><h3>Scegli il tuo <em>cast.</em></h3><p>Puoi combinare franchise e stagioni differenti, anche di paesi diversi.</p></div>
          <div className="rate-a-queen-picker-block"><h4>1. Franchise</h4><FranchisePicker franchises={franchises} selected={selectedFranchises} onChange={changeFranchises} mode="multiple" /></div>
          <div className="rate-a-queen-picker-block"><h4>2. Stagioni</h4>
            {selectedFranchises.length ? <SeasonPicker seasons={visibleSeasons} franchises={selectedFranchiseRows} selected={selectedSeasonIds} onChange={changeSeasons} mode="multiple" /> : <p className="rate-a-queen-muted">Seleziona prima uno o più franchise per visualizzare le stagioni disponibili.</p>}
          </div>
          <div className="rate-a-queen-selection-summary"><strong>{selectedSeasonIds.length} stagioni selezionate</strong><span>{selectedSeasonRows.map(seasonLabel).join(" · ")}</span></div>
          <div className="rate-a-queen-actions"><button type="button" className="rate-a-queen-primary" onClick={nextStep}>Continua <ArrowRight size={16} /></button></div>
        </section>}

        {step === 2 && <section className="rate-a-queen-step">
          <div className="rate-a-queen-step-heading"><span>02 — CAST</span><h3>Il cast di <em>Rate-A-Queen.</em></h3><p>Ogni partecipazione è distinta: una Queen presente in due stagioni compare due volte, con la stagione di riferimento.</p></div>
          <div className="rate-a-queen-cast-toolbar"><strong>{cast.length} partecipazioni</strong><label><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cerca Queen da aggiungere dall’archivio…" /></label></div>
          {availableToRestore.length > 0 && <div className="rate-a-queen-add-list"><small>Ripristina una partecipazione rimossa</small>{availableToRestore.map((item) => <button type="button" key={item.key} onClick={() => setCast((current) => [...current, item])}><span>+</span><strong>{item.name}</strong><small>{item.seasonLabel}</small></button>)}</div>}
          {availableToAdd.length > 0 && <div className="rate-a-queen-add-list"><small>Aggiungi una Queen dall&apos;archivio</small>{availableToAdd.map((item) => <button type="button" key={item.id} onClick={() => addManualQueen(item)}><span>+</span><strong>{item.name}</strong></button>)}</div>}
          <div className="rate-a-queen-cast-list">
            {cast.map((item, index) => <article className="rate-a-queen-cast-item" key={item.key}>
              <span className="rate-a-queen-cast-position">{String(index + 1).padStart(2, "0")}</span>
              <img src={item.imageUrl} alt="" loading="lazy" />
              <div><strong>{item.name}</strong><small>{item.manual ? "Aggiunta manualmente" : item.franchiseName + " · " + item.seasonLabel.split(" · ").slice(-1)[0]}</small></div>
              <div className="rate-a-queen-cast-actions">
                <button type="button" aria-label={"Sposta " + item.name + " in alto"} disabled={index === 0} onClick={() => moveCastItem(index, -1)}><ChevronUp size={16} /></button>
                <button type="button" aria-label={"Sposta " + item.name + " in basso"} disabled={index === cast.length - 1} onClick={() => moveCastItem(index, 1)}><ChevronDown size={16} /></button>
                <button type="button" aria-label={"Rimuovi " + item.name} onClick={() => setCast((current) => current.filter((entry) => entry.key !== item.key))}><Trash2 size={15} /></button>
              </div>
            </article>)}
          </div>
          <div className="rate-a-queen-actions"><button type="button" className="rate-a-queen-secondary" onClick={() => setStep(1)}><ArrowLeft size={16} /> Stagioni</button><button type="button" className="rate-a-queen-primary" onClick={nextStep}>Scegli la modalità <ArrowRight size={16} /></button></div>
        </section>}

        {step === 3 && <section className="rate-a-queen-step">
          <div className="rate-a-queen-step-heading"><span>03 — MODALITÀ</span><h3>Come vuoi creare <em>il tuo Renq?</em></h3><p>Le quattro modalità utilizzano le stesse regole e la stessa esperienza del Renq standard.</p></div>
          <div className="rate-a-queen-mode-grid">
            {modeOptions.map(({ value, label, description, icon: Icon, tone }) => <button type="button" key={value} className={"rate-a-queen-mode-card tone-" + tone + (mode === value ? " is-selected" : "")} aria-pressed={mode === value} onClick={() => setMode(value)}>
              <span><Icon size={22} /></span><strong>{label}</strong><small>{description}</small>{mode === value && <i><Check size={14} /></i>}
            </button>)}
          </div>
          {mode === "battle" && <section className="review-choice-section review-depth-section rate-a-queen-battle-depth"><div className="review-choice-heading"><h3>Profondità dei confronti</h3><p>Scegli quanto approfondire i confronti tra tutte le Queen del cast.</p></div><div className="review-choice-grid review-depth-grid"><button type="button" className={"review-choice-card " + (battleDepth === "quick" ? "is-active" : "")} onClick={() => setBattleDepth("quick")}><Zap size={23}/><strong>Rapida</strong><small>Meno confronti, risultato più veloce.</small></button><button type="button" className={"review-choice-card " + (battleDepth === "standard" ? "is-active" : "")} onClick={() => setBattleDepth("standard")}><Scale size={23}/><strong>Standard</strong><small>Un buon equilibrio tra tempo e precisione.</small></button><button type="button" className={"review-choice-card " + (battleDepth === "deep" ? "is-active" : "")} onClick={() => setBattleDepth("deep")}><Brain size={23}/><strong>Approfondita</strong><small>Più confronti per una classifica dettagliata.</small></button></div><div className="battle-depth-preview"><span>PREVIEW DELLA SFIDA</span><strong>{battlePairCount.toLocaleString("it-IT")} confronti previsti</strong><small>{cast.length} Queen · {battleDepth === "quick" ? "confronti essenziali" : battleDepth === "deep" ? "tutti contro tutti" : "confronti bilanciati"}</small><div className="battle-preview-track"><i style={{width: battleDepth === "quick" ? "34%" : battleDepth === "deep" ? "100%" : "66%"}}/></div></div></section>}
          <section className="review-choice-section rate-a-queen-participation-section">
            <div className="review-choice-heading"><h3>Come vuoi partecipare?</h3><p>Puoi creare la classifica da solo oppure invitare altre persone nella stessa sessione.</p></div>
            <div className="review-choice-grid">
              <button type="button" className={"review-choice-card " + (participation === "solo" ? "is-active" : "")} onClick={() => setParticipation("solo")}><Crown size={23}/><strong>Solo</strong><small>La classifica è tua e puoi scegliere tra Live e Reveal.</small></button>
              <button type="button" className={"review-choice-card " + (participation === "collaborative" ? "is-active" : "")} onClick={() => { setParticipation("collaborative"); setVisibility("reveal"); setAccess("private"); }}><Layers3 size={23}/><strong>Collaborativa</strong><small>Tutti lavorano sullo stesso cast e sulla stessa classifica condivisa.</small></button>
              <button type="button" className={"review-choice-card " + (participation === "competitive" ? "is-active" : "")} onClick={() => { setParticipation("competitive"); setVisibility("reveal"); setAccess("private"); }}><Swords size={23}/><strong>Competitiva</strong><small>Ognuno crea la propria classifica; il risultato viene svelato insieme.</small></button>
            </div>
            {participation !== "solo" && <>
              <label className="collaborator-count">Numero massimo di partecipanti, incluso te <select value={collaborators} onChange={(event) => setCollaborators(Number(event.target.value))}>{[2,3,4,5,6,7,8].map((count) => <option key={count} value={count}>{count}</option>)}</select></label>
              <label className="multiplayer-duration-field">Durata della sessione (minuti)<input type="number" min="1" max="1440" step="1" value={sessionDurationMinutes} onChange={(event) => setSessionDurationMinutes(Math.min(1440, Math.max(1, Number(event.target.value) || 1)))}/><small>Alla scadenza potrai decidere se svelare i risultati o prorogare la sessione.</small></label>
              <p className="rate-a-queen-muted">Il cast selezionato sarà identico per tutti e non potrà essere modificato dai partecipanti.</p>
            </>}
          </section>
          <div className="rate-a-queen-final-settings">
            <label>Titolo del Renq<input maxLength={80} value={title} onChange={(event) => { setTitle(event.target.value); setTitleEdited(true); }} placeholder="Rate-A-Queen · …" /></label>
            {participation === "solo" && <>
              <div className="rate-a-queen-setting-group"><strong>Visibilità</strong><div><button type="button" className={visibility === "live" ? "is-active" : ""} onClick={() => setVisibility("live")}>Live</button><button type="button" className={visibility === "reveal" ? "is-active" : ""} onClick={() => setVisibility("reveal")}>Reveal</button></div></div>
              <div className="rate-a-queen-setting-group"><strong>Accesso</strong><div><button type="button" className={access === "public" ? "is-active" : ""} onClick={() => setAccess("public")}>Pubblico</button><button type="button" className={access === "private" ? "is-active" : ""} onClick={() => setAccess("private")}>Privato</button></div></div>
            </>}
          </div>
          <div className="rate-a-queen-final-summary"><span><Crown size={16} /> {cast.length} Queen · {selectedSeasonIds.length} stagioni</span><small>{selectedSeasonRows.map(seasonLabel).join(" · ")}</small></div>
          <div className="rate-a-queen-actions"><button type="button" className="rate-a-queen-secondary" onClick={() => setStep(2)}><ArrowLeft size={16} /> Modifica cast</button><button type="button" className="rate-a-queen-primary" disabled={busy || !title.trim() || cast.length === 0} onClick={() => void createRenq()}>{busy ? <><LoaderCircle size={16} className="rate-a-queen-spin" /> Creazione…</> : <>Crea il Renq <ArrowRight size={16} /></>}</button></div>
        </section>}

        {notice && <p className="rate-a-queen-notice" role="status">{notice}</p>}
      </section>
    </main>
  );
}
