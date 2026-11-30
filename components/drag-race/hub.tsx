"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { DRAG_RACE_BRAND_IMAGES } from "@/lib/drag-race/brand-art";
import Link from "next/link";
import {
  ArrowUpRight,
  Download,
  Crown,
  Settings2,
  FileSpreadsheet,
  Upload,
  Music2,
  Trophy,
  Users,
  Gamepad2,
  Sparkles,
  Star,
} from "lucide-react";

type CatalogReview = { id: string; entity_type: string; candidate_key: string; records: Record<string, unknown>; status: string; resolution: string | null };
type LegacyCrosswalkReview = { id: string; legacy_id: string; legacy_label: string; candidate_catalog_ids: string[]; candidates: { id: string; name: string }[] };

type Props = {
  canManageCatalog: boolean;
  isOwner: boolean;
  latestImport: { status: string; created_at: string; franchise_count?: number; season_count?: number; queen_count?: number; participation_count: number; duplicate_count: number; error_count?: number } | null;
  catalogFranchises: Array<{id:string;name:string;country_code:string|null}>;
};

const modules = [
  {
    title: "Season Simulator",
    eyebrow: "CREA IL TUO SHOW",
    desc: "Crea il cast, assegna le challenge e vivi una stagione tutta tua.",
    tags: ["CREA", "SIMULA"],
    icon: Users,
    href: "/drag-race/season-simulator",
    status: "Gioca",
    tone: "rose",
  },
  {
    title: "Track Record",
    eyebrow: "SCRIVI LA STORIA",
    desc: "Costruisci la tua storia episodio dopo episodio e celebra le vincitrici.",
    tags: ["PPE", "HALL OF FAME"],
    icon: Trophy,
    href: "/drag-race/track-record",
    status: "Gioca",
    tone: "violet",
  },
  {
    title: "Guess Them All",
    eyebrow: "METTI ALLA PROVA LA MEMORIA",
    desc: "Riconosci le Queen dei franchise selezionati e completa la sfida.",
    tags: ["QUIZ", "QUEEN"],
    icon: Gamepad2,
    href: "/drag-race/guess-them-all",
    status: "Gioca",
    tone: "lilac",
  },
  {
    title: "Lalaparuza",
    eyebrow: "THE MAIN EVENT",
    desc: "Entra nella battaglia: Guess the Lipsync, Slayoff e Lipsync for Your Life.",
    tags: ["MUSICA", "BATTAGLIE"],
    icon: Music2,
    href: "/drag-race/lalaparuza",
    status: "Gioca",
    tone: "plum",
  },
] as const;

export function DragRaceHub({ canManageCatalog, isOwner, latestImport, catalogFranchises }: Props) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [applyingCatalog, setApplyingCatalog] = useState(false);
  const [message, setMessage] = useState("");
  const [reviews, setReviews] = useState<CatalogReview[]>([]);
  const [runSummary, setRunSummary] = useState<{ id?: string; status: string; created_at: string; franchise_count?: number; season_count?: number; queen_count?: number; participation_count: number; duplicate_count: number; error_count?: number } | null>(latestImport);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [legacyReviews, setLegacyReviews] = useState<LegacyCrosswalkReview[]>([]);
  const [legacyChoices, setLegacyChoices] = useState<Record<string, string>>({});
  const [resolvingLegacyId, setResolvingLegacyId] = useState<string | null>(null);
  const [manualEntryOpen,setManualEntryOpen]=useState(false);
  const [manualKind,setManualKind]=useState<"NEW_FRANCHISE"|"NEW_SEASON">("NEW_SEASON");
  const [manualFranchiseId,setManualFranchiseId]=useState(catalogFranchises[0]?.id??"");
  const [manualFranchiseName,setManualFranchiseName]=useState("");
  const [manualFranchiseImage,setManualFranchiseImage]=useState("");
  const [manualCountryCode,setManualCountryCode]=useState("");
  const [manualSeasonNumber,setManualSeasonNumber]=useState("1");
  const [manualPoster,setManualPoster]=useState("");
  const [manualQueens,setManualQueens]=useState<Array<{name:string;imageUrl:string}>>([{name:"",imageUrl:""}]);
  const [savingManualEntry,setSavingManualEntry]=useState(false);

  const refreshReviews = useCallback(async () => {
    if (!canManageCatalog) return;
    setLoadingReviews(true);
    try {
      const response = await fetch("/api/drag-race/catalog/reviews", { cache: "no-store" });
      const result = await response.json();
      if (response.ok) {
        setReviews(result.reviews ?? []);
        setRunSummary(result.run ?? null);
      }
    } finally {
      setLoadingReviews(false);
    }
  }, [canManageCatalog]);

  const refreshLegacyCrosswalk = useCallback(async () => {
    if (!canManageCatalog) return;
    try {
      const response = await fetch("/api/drag-race/catalog/crosswalk", { cache: "no-store" });
      const result = await response.json();
      if (response.ok) {
        const rows: LegacyCrosswalkReview[] = result.reviews ?? [];
        setLegacyReviews(rows);
        setLegacyChoices((current) => {
          const next = { ...current };
          for (const row of rows) {
            if (!next[row.id] && row.candidates.length === 1) next[row.id] = row.candidates[0].id;
          }
          return next;
        });
      }
    } catch {
      setMessage("Impossibile caricare il crosswalk delle identità legacy.");
    }
  }, [canManageCatalog]);

  useEffect(() => {
    void Promise.resolve().then(() => {
      void refreshReviews();
      void refreshLegacyCrosswalk();
    });
  }, [refreshReviews, refreshLegacyCrosswalk]);

  async function resolveReview(reviewId: string, resolution: string) {
    setResolvingId(reviewId);
    setMessage("");
    try {
      const response = await fetch("/api/drag-race/catalog/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewId, resolution }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Decisione non salvata.");
      await refreshReviews();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Errore durante la revisione.");
    } finally {
      setResolvingId(null);
    }
  }

  async function applyCatalog() {
    if (!runSummary?.id || runSummary.status !== "NEEDS_REVIEW" || reviews.length > 0 || (runSummary.error_count ?? 0) > 0) return;
    const confirmed = window.confirm("Confermi l'applicazione delle nuove aggiunte?\nFranchise: "+(runSummary.franchise_count??0)+"\nStagioni: "+(runSummary.season_count??0)+"\nNuove Queen: "+(runSummary.queen_count??0)+"\nPartecipazioni: "+runSummary.participation_count+"\nI dati legacy e le partite degli utenti non verranno eliminati.");
    if (!confirmed) return;
    setApplyingCatalog(true);
    setMessage("Applicazione atomica del catalogo in corso…");
    try {
      const response = await fetch("/api/drag-race/catalog/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ syncRunId: runSummary.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Applicazione del catalogo non riuscita.");
      const applied = result.result;
      setMessage(`Catalogo applicato: ${applied.franchises} franchise, ${applied.seasons} stagioni, ${applied.queens} Queen e ${applied.participations} partecipazioni.`);
      await refreshReviews();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Errore durante l'applicazione del catalogo.");
    } finally {
      setApplyingCatalog(false);
    }
  }

  async function submitManualEntry(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(savingManualEntry)return;
    setSavingManualEntry(true);setMessage("");
    try{
      const payload={
        kind:manualKind,
        franchiseId:manualKind==="NEW_SEASON"?manualFranchiseId:undefined,
        franchiseName:manualKind==="NEW_FRANCHISE"?manualFranchiseName:undefined,
        franchiseImageUrl:manualKind==="NEW_FRANCHISE"?manualFranchiseImage:undefined,
        countryCode:manualKind==="NEW_FRANCHISE"?manualCountryCode:undefined,
        seasonNumber:manualSeasonNumber,posterUrl:manualPoster,queens:manualQueens,
      };
      const response=await fetch("/api/drag-race/catalog/manual-add",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Inserimento non riuscito.");
      setMessage("Workbook Excel aggiornato e importazione preparata. "+(result.counts?.identityReviews?result.counts.identityReviews+" identità da revisionare. ":"")+"Completa le revisioni e applica il catalogo.");
      setManualEntryOpen(false);
      setManualFranchiseName("");setManualFranchiseImage("");setManualCountryCode("");setManualPoster("");setManualSeasonNumber("1");
      setManualQueens([{name:"",imageUrl:""}]);
      await refreshReviews();
    }catch(error){setMessage(error instanceof Error?error.message:"Errore durante l'inserimento nel catalogo.");}
    finally{setSavingManualEntry(false);}
  }

  async function resolveLegacyReview(reviewId: string, resolution: "MATCH" | "NO_MATCH") {
    setResolvingLegacyId(reviewId);
    setMessage("");
    try {
      const response = await fetch("/api/drag-race/catalog/crosswalk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewId,
          resolution,
          catalogEntityId: resolution === "MATCH" ? legacyChoices[reviewId] : null,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Decisione crosswalk non salvata.");
      await refreshLegacyCrosswalk();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Errore durante la riconciliazione legacy.");
    } finally {
      setResolvingLegacyId(null);
    }
  }

  async function importWorkbook() {
    if (!selectedFile) return;
    setBusy(true);
    setMessage("Validazione e archiviazione del workbook in corso…");
    try {
      const body = new FormData();
      body.append("file", selectedFile);
      const response = await fetch("/api/drag-race/catalog/sync", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Importazione non riuscita.");
      const counts = result.counts;
      setMessage(result.alreadyStaged
        ? "Questo workbook è già stato acquisito. Non è stato creato un nuovo import."
        : `Workbook acquisito: ${counts.participations} partecipazioni, ${counts.seasons} stagioni, ${counts.franchises} franchise. Da revisionare: ${counts.repeatedQueenNames} gruppi Queen, ${counts.franchiseNameReviews} allineamenti franchise, ${counts.missingPosters} poster mancanti.`);
      setSelectedFile(null);
      await refreshReviews();
      const input = document.getElementById("drag-race-catalog-workbook") as HTMLInputElement | null;
      if (input) input.value = "";
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Errore durante l'importazione.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="drag-race-page drag-race-pop-hub">
      <section className="world-hub-hero world-hub-drag drag-race-pop-hero">
        <div className="world-hub-copy drag-race-pop-hero-copy">
          <span className="drag-race-pop-overline"><Sparkles size={12} /> RENQD ORIGINAL · DRAG RACE</span>
          <h1>Make it<br /><em>iconic.</em></h1>
          <p>La tua scena, le tue Queen, le tue regole. Crea, gioca e riscrivi ogni stagione.</p>
          <div className="world-hub-tags drag-race-pop-tags">
            <i>QUEEN</i><i>LIPSYNC</i><i>CREATIVITÀ</i>
          </div>
          <div className="drag-race-pop-edition"><Star size={11} fill="currentColor" /> THE POP COLLECTIBLE EDITION</div>
        </div>

        <div className="world-hub-art world-hub-drag-art drag-race-pop-portraits" aria-hidden="true">
          <div className="drag-race-pop-portrait drag-race-pop-portrait-one">
            <img src={DRAG_RACE_BRAND_IMAGES.trixie} alt="" referrerPolicy="no-referrer" decoding="async" onError={(event) => {
              const image = event.currentTarget;
              if (image.dataset.fallbackUsed) return;
              image.dataset.fallbackUsed = "true";
              image.src = DRAG_RACE_BRAND_IMAGES.trixieFallback;
            }} />
            <span>THE ICON</span>
          </div>
          <div className="drag-race-pop-portrait drag-race-pop-portrait-two">
            <img src={DRAG_RACE_BRAND_IMAGES.naomi} alt="" referrerPolicy="no-referrer" decoding="async" onError={(event) => {
              const image = event.currentTarget;
              if (image.dataset.fallbackUsed) return;
              image.dataset.fallbackUsed = "true";
              image.src = DRAG_RACE_BRAND_IMAGES.naomiFallback;
            }} />
            <span>THE SUPERMODEL</span>
          </div>
          <div className="drag-race-pop-portrait drag-race-pop-portrait-three">
            <img src={DRAG_RACE_BRAND_IMAGES.monet} alt="" referrerPolicy="no-referrer" decoding="async" onError={(event) => {
              const image = event.currentTarget;
              if (image.dataset.fallbackUsed) return;
              image.dataset.fallbackUsed = "true";
              image.src = DRAG_RACE_BRAND_IMAGES.monetFallback;
            }} />
            <span>THE WINNER</span>
          </div>
          <div className="drag-race-pop-spark drag-race-pop-spark-one">✦</div>
          <div className="drag-race-pop-spark drag-race-pop-spark-two">✧</div>
        </div>
        <div className="drag-race-pop-hero-orbit" aria-hidden="true">R</div>
      </section>

      <section className="drag-race-modules drag-race-pop-modules">
        <div className="drag-race-section-heading drag-race-pop-section-heading">
          <span className="drag-race-kicker">SCEGLI LA TUA ESPERIENZA</span>
          <h2>Choose your <em>stage.</em></h2>
          <p>Quattro modi per entrare nella storia di Drag Race.</p>
        </div>
        <div className="drag-race-module-grid drag-race-pop-grid">
          {modules.map(({ title, eyebrow, desc, tags, icon: Icon, href, status, tone }, index) => (
            <Link className="drag-race-module-card drag-race-pop-card" data-tone={tone} key={title} href={href}>
              <span className="drag-race-pop-card-top">
                <span className="drag-race-pop-card-edition">RENQD · ORIGINAL</span>
                <span className="drag-race-pop-card-number">0{index + 1}</span>
              </span>
              <span className="drag-race-pop-card-art" aria-hidden="true">
                <span className="drag-race-pop-card-halo" />
                <Icon size={34} strokeWidth={1.65} />
                <span className="drag-race-pop-card-star">✦</span>
              </span>
              <span className="drag-race-module-copy drag-race-pop-card-copy">
                <span className="drag-race-pop-card-eyebrow">{eyebrow}</span>
                <strong>{title}</strong>
                <small>{desc}</small>
                <span className="drag-race-module-tags drag-race-pop-card-tags">
                  {tags.map((tag) => <i key={tag}>{tag}</i>)}
                </span>
              </span>
              <span className="drag-race-module-status drag-race-pop-card-status is-ready">
                {status}<ArrowUpRight size={15} />
              </span>
              <span className="drag-race-pop-card-shine" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      {canManageCatalog && (
        <details className="drag-race-staff-tools drag-race-pop-staff-tools drag-race-catalog-admin">
          <summary aria-label="Gestione catalogo" title="Gestione catalogo">
            <Settings2 size={17} aria-hidden="true" />
            <span className="drag-race-catalog-admin-sr-only">Gestione catalogo</span>
          </summary>
          <div className="drag-race-catalog-admin-body">
            <div className="drag-race-catalog-admin-heading">
              <FileSpreadsheet size={22} />
              <div><strong>Catalogo ufficiale</strong><small>Il workbook Excel è la fonte amministrativa. L&apos;import prepara i dati e li mette in revisione: non pubblica automaticamente identità ambigue.</small></div>
            </div>
            {isOwner&&<a className="drag-race-workbook-download" href="/api/drag-race/catalog/workbook"><Download size={15}/> Scarica Excel aggiornato</a>}
            <section className="drag-race-manual-entry">
              <button type="button" className="drag-race-manual-entry-toggle" onClick={()=>setManualEntryOpen(value=>!value)}>
                {manualEntryOpen?"Chiudi inserimento":"Aggiungi franchise o stagione"}
              </button>
              {manualEntryOpen&&<form className="drag-race-manual-entry-form" onSubmit={submitManualEntry}>
                <div className="drag-race-manual-kind" role="group" aria-label="Tipo di inserimento">
                  <button type="button" className={manualKind==="NEW_SEASON"?"is-active":""} onClick={()=>setManualKind("NEW_SEASON")}>Nuova stagione</button>
                  <button type="button" className={manualKind==="NEW_FRANCHISE"?"is-active":""} onClick={()=>setManualKind("NEW_FRANCHISE")}>Nuovo franchise</button>
                </div>
                {manualKind==="NEW_FRANCHISE"?<>
                  <label>Nome franchise<input required maxLength={100} value={manualFranchiseName} onChange={event=>setManualFranchiseName(event.target.value)} placeholder="Es. Drag Race Japan"/></label>
                  <label>Title Card · URL immagine<input required type="url" value={manualFranchiseImage} onChange={event=>setManualFranchiseImage(event.target.value)} placeholder="https://…"/></label>
                  <label>Paese · rilevato automaticamente dal nome, modificabile<select value={manualCountryCode} onChange={event=>setManualCountryCode(event.target.value)}>
                    <option value="">Rilevamento automatico</option>
                    {Object.entries({US:"Stati Uniti",GB:"Regno Unito",CA:"Canada",AU:"Australia",NZ:"Nuova Zelanda",DE:"Germania",FR:"Francia",NL:"Paesi Bassi",BE:"Belgio",SE:"Svezia",ES:"Spagna",IT:"Italia",BR:"Brasile",MX:"Messico",TH:"Thailandia",PH:"Filippine",JP:"Giappone",KR:"Corea del Sud",IN:"India",ZA:"Sudafrica",TW:"Taiwan",AR:"Argentina",CL:"Cile",PL:"Polonia",PT:"Portogallo"}).map(([code,name])=><option key={code} value={code}>{name}</option>)}
                  </select></label>
                </>:<label>Franchise<select required value={manualFranchiseId} onChange={event=>setManualFranchiseId(event.target.value)}>
                  <option value="">Seleziona un franchise…</option>
                  {catalogFranchises.map(franchise=><option key={franchise.id} value={franchise.id}>{franchise.name}</option>)}
                </select></label>}
                <label>Numero stagione<input required type="number" min="1" max="100" value={manualSeasonNumber} onChange={event=>setManualSeasonNumber(event.target.value)}/></label>
                <label>Poster stagione · URL immagine<input required type="url" value={manualPoster} onChange={event=>setManualPoster(event.target.value)} placeholder="https://…"/></label>
                <div className="drag-race-manual-queens-heading"><strong>Cast della stagione</strong><small>{manualQueens.length} Queen inserite</small></div>
                {manualQueens.map((queen,index)=><div className="drag-race-manual-queen-row" key={index}>
                  <label>Nome Queen<input required maxLength={120} value={queen.name} onChange={event=>setManualQueens(current=>current.map((item,i)=>i===index?{...item,name:event.target.value}:item))} placeholder="Nome della Queen"/></label>
                  <label>CastMug · URL immagine<input required type="url" value={queen.imageUrl} onChange={event=>setManualQueens(current=>current.map((item,i)=>i===index?{...item,imageUrl:event.target.value}:item))} placeholder="https://…"/></label>
                  <button type="button" aria-label={"Rimuovi Queen "+(index+1)} disabled={manualQueens.length===1} onClick={()=>setManualQueens(current=>current.filter((_,i)=>i!==index))}>×</button>
                </div>)}
                <button type="button" className="drag-race-manual-add-queen" disabled={manualQueens.length>=60} onClick={()=>setManualQueens(current=>[...current,{name:"",imageUrl:""}])}>+ Aggiungi Queen</button>
                <button type="submit" className="drag-race-manual-submit" disabled={savingManualEntry||!manualQueens.length||!manualSeasonNumber||!manualPoster||(!manualFranchiseId&&manualKind==="NEW_SEASON")}>{savingManualEntry?"Aggiornamento Excel e sincronizzazione…":"Aggiorna Excel e prepara sincronizzazione"}</button>
                <p>Le righe vengono aggiunte senza eliminare o sovrascrivere quelle esistenti. Le identità Queen già presenti richiedono una revisione OWNER prima dell&apos;applicazione.</p>
              </form>}
            </section>
            {catalogFranchises.length===0?<>
              <label className="drag-race-catalog-file-label" htmlFor="drag-race-catalog-workbook">Seleziona il workbook iniziale .xlsx</label>
              <input id="drag-race-catalog-workbook" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} />
              <button type="button" onClick={importWorkbook} disabled={busy || !selectedFile}>
                <Upload size={15} /> {busy ? "Acquisizione in corso…" : "Acquisisci e valida workbook"}
              </button>
            </>:<p className="drag-race-catalog-upload-locked">Catalogo già inizializzato: il caricamento integrale è disattivato per evitare duplicazioni. Le nuove franchise e stagioni si inseriscono dal modulo qui sopra, che aggiorna Excel e prepara la sincronizzazione incrementale.</p>}
            {message && <small role="status" className="drag-race-catalog-import-message">{message}</small>}
            {runSummary && <small className="drag-race-catalog-last-import">Ultimo import: {runSummary.status} · {new Date(runSummary.created_at).toLocaleString("it-IT")} · {runSummary.participation_count} partecipazioni · {runSummary.duplicate_count} revisioni</small>}
            {isOwner && runSummary?.status === "NEEDS_REVIEW" && reviews.length === 0 && (runSummary.error_count ?? 0) === 0 && (
              <div className="drag-race-catalog-apply">
                <p>Non restano revisioni aperte né righe non valide. Puoi applicare il catalogo normalizzato; l&apos;operazione non modifica le tabelle legacy né i dati delle partite.</p>
                <button type="button" onClick={() => void applyCatalog()} disabled={applyingCatalog || loadingReviews}>
                  {applyingCatalog ? "Applicazione in corso…" : "Applica catalogo in Supabase"}
                </button>
              </div>
            )}
            <div className="drag-race-catalog-review-heading"><strong>Revisione catalogo</strong><button type="button" onClick={() => void refreshReviews()} disabled={loadingReviews}>{loadingReviews ? "Aggiornamento…" : "Aggiorna"}</button></div>
            {reviews.length === 0 ? <small className="drag-race-catalog-review-empty">{loadingReviews ? "Caricamento revisioni…" : runSummary?.status === "NEEDS_REVIEW" ? "Tutte le revisioni sono state risolte." : "Nessuna revisione in attesa. Acquisisci prima il workbook ufficiale."}</small> : (
              <div className="drag-race-catalog-review-list">
                {reviews.slice(0, showAllReviews ? reviews.length : 12).map((review) => {
                  const appearances = Array.isArray(review.records?.appearances) ? review.records.appearances as Record<string, unknown>[] : [];
                  const franchiseRecords = review.records?.kind === "franchise_name_reconciliation" ? review.records : null;
                  const isOpen = review.status === "OPEN";
                  return <article className="drag-race-catalog-review-card" key={review.id}>
                    <div className="drag-race-catalog-review-top"><span>{review.entity_type === "QUEEN" ? "IDENTITÀ QUEEN" : review.entity_type === "FRANCHISE" ? "NOMI FRANCHISE" : "POSTER STAGIONE"}</span><b>{isOpen ? "DA REVISIONARE" : "RISOLTA"}</b></div>
                    <strong>{review.candidate_key}</strong>
                    {review.entity_type === "QUEEN" && <><small>{appearances.length} presenze: {appearances.slice(0,3).map((item) => String(item.franchise) + " · S" + String(item.season)).join(" / ")}{appearances.length > 3 ? " / +" + (appearances.length - 3) : ""}</small>{Array.isArray(review.records?.existingQueens)&&review.records.existingQueens.length>0&&<small>Identità già presenti: {(review.records.existingQueens as Array<{name:string;id:string}>).map(item=>item.name+" · "+item.id.slice(0,8)).join(" / ")}</small>}</>}
                    {review.entity_type === "FRANCHISE" && franchiseRecords && <small>Catalogo: {String((franchiseRecords.catalog as string[] | undefined)?.join(", ") ?? "—")} · Foglio Franchise: {String((franchiseRecords.franchiseSheet as string[] | undefined)?.join(", ") ?? "—")} · Poster: {String((franchiseRecords.posterSheet as string[] | undefined)?.join(", ") ?? "—")}</small>}
                    {review.entity_type === "SEASON" && <small>Poster mancante: {String(review.records?.franchise)} · Stagione {String(review.records?.season)}</small>}
                    {!isOpen && <small>Decisione: {review.resolution}</small>}
                    {isOpen && isOwner && <div className="drag-race-catalog-review-actions">
                      {review.entity_type === "QUEEN" && <><button type="button" disabled={resolvingId === review.id} onClick={() => void resolveReview(review.id,"SAME_IDENTITY")}>Stessa Queen</button><button type="button" disabled={resolvingId === review.id} onClick={() => void resolveReview(review.id,"SEPARATE_IDENTITIES")}>Identità separate</button></>}
                      {review.entity_type === "FRANCHISE" && <><button type="button" disabled={resolvingId === review.id} onClick={() => void resolveReview(review.id,"USE_CATALOG_NAMES")}>Usa nomi Catalogo</button><button type="button" disabled={resolvingId === review.id} onClick={() => void resolveReview(review.id,"KEEP_DISTINCT")}>Mantieni distinti</button></>}
                      {review.entity_type === "SEASON" && <><button type="button" disabled={resolvingId === review.id} onClick={() => void resolveReview(review.id,"SKIP_POSTER")}>Continua senza poster</button><button type="button" disabled={resolvingId === review.id} onClick={() => void resolveReview(review.id,"POSTER_PENDING")}>Poster da completare</button></>}
                    </div>}
                  </article>;
                })}
                {reviews.length > 12 && <button type="button" className="drag-race-catalog-show-more" onClick={() => setShowAllReviews((value) => !value)}>{showAllReviews ? "Mostra meno" : "Mostra tutte le " + reviews.length + " revisioni"}</button>}
              </div>
            )}
            {message && <small role="status" className="drag-race-catalog-import-message">{message}</small>}
            {isOwner && legacyReviews.length > 0 && (
              <section className="drag-race-legacy-crosswalk">
                <div className="drag-race-catalog-review-heading"><strong>Riconciliazione Queen legacy</strong><small>{legacyReviews.length} identità da verificare</small></div>
                <p>Queste Queen esistono nello storico precedente ma non hanno una corrispondenza esatta nel nuovo catalogo. I suggerimenti non sono abbinamenti automatici.</p>
                {legacyReviews.map((review) => (
                  <article className="drag-race-legacy-crosswalk-card" key={review.id}>
                    <strong>{review.legacy_label}</strong>
                    <small>ID storico: {review.legacy_id}</small>
                    <select value={legacyChoices[review.id] ?? ""} onChange={(event) => setLegacyChoices((current) => ({ ...current, [review.id]: event.target.value }))}>
                      <option value="">Seleziona la Queen corrispondente…</option>
                      {review.candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
                    </select>
                    <div className="drag-race-catalog-review-actions">
                      <button type="button" disabled={resolvingLegacyId === review.id || !legacyChoices[review.id]} onClick={() => void resolveLegacyReview(review.id,"MATCH")}>Conferma corrispondenza</button>
                      <button type="button" disabled={resolvingLegacyId === review.id} onClick={() => void resolveLegacyReview(review.id,"NO_MATCH")}>Nessuna corrispondenza</button>
                    </div>
                  </article>
                ))}
              </section>
            )}
            {isOwner && <p className="drag-race-catalog-owner-note">Le corrispondenze legacy vengono registrate nello storico; i record originali restano conservati.</p>}
          </div>
        </details>
      )}

      <section className="drag-race-hub-shortcuts drag-race-pop-shortcuts">
        <Link href="/drag-race/leaderboards"><Trophy size={16} /> Classifiche community <ArrowUpRight size={14} /></Link>
        <Link href="/profile?section=drag-race"><Crown size={16} /> I tuoi risultati <ArrowUpRight size={14} /></Link>
      </section>
      <div className="drag-race-back"><Link href="/home">← Torna alla Home</Link></div>
    </main>
  );
}
