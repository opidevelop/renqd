"use client";

import { useState } from "react";
import { DRAG_RACE_BRAND_IMAGES } from "@/lib/drag-race/brand-art";
import Link from "next/link";
import {
  ArrowUpRight,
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

type Props = {
  canManageCatalog: boolean;
  isOwner: boolean;
  latestImport: { status: string; created_at: string; participation_count: number; duplicate_count: number } | null;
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

export function DragRaceHub({ canManageCatalog, isOwner, latestImport }: Props) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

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
          <summary>
            <Settings2 size={16} aria-hidden="true" />
            Gestione catalogo
            <span>OWNER · ADMIN · Excel ↔ Supabase</span>
          </summary>
          <div className="drag-race-catalog-admin-body">
            <div className="drag-race-catalog-admin-heading">
              <FileSpreadsheet size={22} />
              <div><strong>Catalogo ufficiale</strong><small>Il workbook Excel è la fonte amministrativa. L&apos;import prepara i dati e li mette in revisione: non pubblica automaticamente identità ambigue.</small></div>
            </div>
            <label className="drag-race-catalog-file-label" htmlFor="drag-race-catalog-workbook">Seleziona il workbook .xlsx</label>
            <input id="drag-race-catalog-workbook" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} />
            <button type="button" onClick={importWorkbook} disabled={busy || !selectedFile}>
              <Upload size={15} /> {busy ? "Acquisizione in corso…" : "Acquisisci e valida workbook"}
            </button>
            {message && <small role="status" className="drag-race-catalog-import-message">{message}</small>}
            {latestImport && <small className="drag-race-catalog-last-import">Ultimo import: {latestImport.status} · {new Date(latestImport.created_at).toLocaleString("it-IT")} · {latestImport.participation_count} partecipazioni · {latestImport.duplicate_count} revisioni</small>}
            {isOwner && <p className="drag-race-catalog-owner-note">Il download Excel aggiornato sarà disponibile quando sarà attiva la sincronizzazione bidirezionale verificata.</p>}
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
