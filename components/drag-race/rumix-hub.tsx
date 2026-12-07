"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChevronDown, ChevronUp, Disc3, FileSpreadsheet, Headphones, Music2, Plus, Search, Trash2, RotateCcw, UploadCloud, Trophy } from "lucide-react";
import { MusicPreviewButton } from "@/components/music-preview-button";
import { FranchiseBanner } from "@/components/franchise-banner";

type Franchise = { id: string; name: string };
type Season = { id: string; name: string; season_number: number | null; year: number | null; franchise_id: string };
type Queen = { id: string; name: string; aliases?: string[]; image_url?: string | null };
type Participation = { queen_id: string; season_id: string };
type Song = {
  id: string; song_code: string; title: string; version_label: string; year: number;
  franchise_id: string; season_id: string; audio_status: string; audioAvailable: boolean;
  franchise: Franchise | null; season: Season | null; duration_seconds?: number | null;
};
type Verse = {
  id: string; song_id: string; queen_id: string; start_seconds: number; end_seconds: number; lyrics: string;
  song: { id: string; song_code: string; title: string; version_label: string; year: number; audio_status: string; audioAvailable: boolean } | null;
  queen: Queen | null; season: Season | null; franchise: Franchise | null;
};
type DeletedVerse = { id: string; start_seconds: number; end_seconds: number; deleted_at: string; song: { title: string; song_code: string } | null; queen: { name: string } | null };
type Catalog = { songs: Song[]; verses: Verse[]; franchises: Franchise[]; seasons: Season[]; queens: Queen[]; participations: Participation[] };
type Tab = "VERSES" | "VOTY" | "RUMIXES";
type Mode = "renq" | "battle" | "speed" | "grade";

const emptyCatalog: Catalog = { songs: [], verses: [], franchises: [], seasons: [], queens: [], participations: [] };
const modeOptions: Array<{ value: Mode; label: string }> = [
  { value: "renq", label: "Renq" }, { value: "battle", label: "Battle" },
  { value: "speed", label: "Speed" }, { value: "grade", label: "Grade" },
];

function seasonType(name: string) {
  const value = name.toLowerCase();
  if (value.includes("global all stars")) return "Global All Stars";
  if (value.includes("all winners")) return "All Winners";
  if (value.includes("vs the world")) return "Vs the World";
  if (value.includes("all stars")) return "All Stars";
  if (value.includes("special")) return "Speciali";
  return "Regular";
}

function errorMessage(value: unknown, fallback: string) {
  return value && typeof value === "object" && "error" in value && typeof (value as {error?:unknown}).error === "string"
    ? String((value as {error:string}).error) : fallback;
}

export function RumixHub({ isOwner, isStaff }: { isOwner: boolean; isStaff: boolean }) {
  const router = useRouter();
  const [catalog, setCatalog] = useState<Catalog>(emptyCatalog);
  const [deletedVerses, setDeletedVerses] = useState<DeletedVerse[]>([]);
  const currentYear = new Date().getFullYear();
  const [tab, setTab] = useState<Tab>("VERSES");
  const [expandedTab, setExpandedTab] = useState<Tab | null>(null);
  const [mode, setMode] = useState<Mode>("renq");
  const [visibility, setVisibility] = useState<"reveal" | "live">("reveal");
  const [year, setYear] = useState(currentYear);
  const [franchiseFilter, setFranchiseFilter] = useState("");
  const [seasonFilter, setSeasonFilter] = useState("");
  const [queenFilter, setQueenFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("Tutte");
  const [search, setSearch] = useState("");
  const [selectedVerses, setSelectedVerses] = useState<string[]>([]);
  const [votySelection, setVotySelection] = useState<{ year: number; ids: string[] } | null>(null);
  const [selectedSongs, setSelectedSongs] = useState<string[]>([]);
  const [title, setTitle] = useState("Verses");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [adminOpen, setAdminOpen] = useState(false);

  const [verseSongCode, setVerseSongCode] = useState("");
  const [verseQueenId, setVerseQueenId] = useState("");
  const [verseStart, setVerseStart] = useState("");
  const [verseEnd, setVerseEnd] = useState("");
  const [verseLyrics, setVerseLyrics] = useState("");

  const [songCode, setSongCode] = useState("");
  const [songTitle, setSongTitle] = useState("");
  const [songVersion, setSongVersion] = useState("Versione 1");
  const [songFranchise, setSongFranchise] = useState("");
  const [songSeason, setSongSeason] = useState("");
  const [songYear, setSongYear] = useState(String(currentYear));
  const [uploadSongId, setUploadSongId] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioAuthorized, setAudioAuthorized] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);

  const loadCatalog = useCallback(async () => {
    try {
      const [catalogResponse, trashResponse] = await Promise.all([
        fetch("/api/drag-race/rumix/catalog", { cache: "no-store" }),
        isOwner ? fetch("/api/drag-race/rumix/trash", { cache: "no-store" }) : Promise.resolve(null),
      ]);
      const catalogData = await catalogResponse.json();
      if (!catalogResponse.ok) throw new Error(errorMessage(catalogData, "Catalogo non disponibile."));
      setCatalog({ ...emptyCatalog, ...catalogData });
      setVotySelection(null);
      const trashData = trashResponse ? await trashResponse.json().catch(() => ({})) : { verses: [] };
      setDeletedVerses(trashData.verses ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossibile caricare il catalogo Rumix.");
    } finally {
      setLoading(false);
    }
  }, [isOwner]);

  useEffect(() => { void Promise.resolve().then(loadCatalog); }, [loadCatalog]);

  const availableYears = useMemo(() => Array.from(new Set([currentYear, ...catalog.songs.map((song) => Number(song.year)), ...catalog.verses.map((verse) => Number(verse.song?.year))].filter((value) => Number.isInteger(value) && value > 1900))).sort((a,b)=>b-a), [catalog.songs, catalog.verses, currentYear]);
  const allVotyIds = useMemo(() => catalog.verses.filter((verse) => verse.song?.audioAvailable && Number(verse.song.year) === year).map((verse) => verse.id), [catalog.verses, year]);
  const selectedVoty = votySelection?.year === year ? votySelection.ids : allVotyIds;
  const setSelectedVoty = (ids: string[]) => setVotySelection({ year, ids });

  const filteredVerses = useMemo(() => catalog.verses.filter((verse) => {
    const song = verse.song;
    if (!song || !song.audioAvailable) return false;
    if (tab === "VOTY" && Number(song.year) !== year) return false;
    if (tab !== "VOTY" && yearFilter && Number(song.year) !== Number(yearFilter)) return false;
    if (franchiseFilter && verse.franchise?.id !== franchiseFilter) return false;
    if (seasonFilter && verse.season?.id !== seasonFilter) return false;
    if (queenFilter && verse.queen?.id !== queenFilter) return false;
    if (typeFilter !== "Tutte" && seasonType(verse.season?.name ?? "") !== typeFilter) return false;
    const term = search.trim().toLowerCase();
    if (term && !(song.title + " " + song.song_code + " " + (verse.queen?.name ?? "") + " " + (verse.franchise?.name ?? "") + " " + (verse.season?.name ?? "")).toLowerCase().includes(term)) return false;
    return true;
  }), [catalog.verses, tab, year, yearFilter, franchiseFilter, seasonFilter, queenFilter, typeFilter, search]);

  const filteredSongs = useMemo(() => catalog.songs.filter((song) => {
    if (!song.audioAvailable) return false;
    if (franchiseFilter && song.franchise_id !== franchiseFilter) return false;
    if (yearFilter && Number(song.year) !== Number(yearFilter)) return false;
    if (seasonFilter && song.season_id !== seasonFilter) return false;
    if (typeFilter !== "Tutte" && seasonType(song.season?.name ?? "") !== typeFilter) return false;
    const term = search.trim().toLowerCase();
    if (term && !(song.title + " " + song.song_code + " " + song.version_label + " " + (song.franchise?.name ?? "") + " " + (song.season?.name ?? "")).toLowerCase().includes(term)) return false;
    return true;
  }), [catalog.songs, yearFilter, franchiseFilter, seasonFilter, typeFilter, search]);

  const selectedSong = catalog.songs.find((song) => song.song_code === verseSongCode) ?? null;
  const eligibleQueens = selectedSong ? catalog.queens.filter((queen) => catalog.participations.some((entry) => entry.queen_id === queen.id && entry.season_id === selectedSong.season_id)) : [];
  const selectedOwnerSong = catalog.songs.find((song) => song.id === uploadSongId) ?? null;
  const seasonsForSongFranchise = catalog.seasons.filter((season) => season.franchise_id === songFranchise);

  function toggleSelection(id: string, ids: string[], setter: (next: string[]) => void) {
    setter(ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]);
  }
  function selectVisible(ids: string[], setter: (next: string[]) => void, current: string[]) {
    const merged = new Set(current);
    ids.forEach((id) => merged.add(id));
    setter(Array.from(merged));
  }
  function deselectVisible(ids: string[], setter: (next: string[]) => void, current: string[]) {
    const remove = new Set(ids);
    setter(current.filter((id) => !remove.has(id)));
  }

  async function createRanking() {
    setBusy(true); setError(""); setMessage("");
    try {
      const selectedIds = tab === "RUMIXES" ? selectedSongs : tab === "VOTY" ? selectedVoty : selectedVerses;
      if (!selectedIds.length) throw new Error("Seleziona almeno un elemento con audio disponibile.");
      const defaultTitle = tab === "VOTY" ? "VOTY " + year : tab === "RUMIXES" ? "Rumixes" : "Verses";
      const response = await fetch("/api/drag-race/rumix/create-ranking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: tab, selectedIds, mode, title: title.trim() || defaultTitle, year, visibility }),
      });
      const result = await response.json();
      if (!response.ok || !result.id) throw new Error(errorMessage(result, "Non è stato possibile avviare il Renq."));
      router.push("/renq/" + result.id);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore durante la creazione del Renq.");
    } finally {
      setBusy(false);
    }
  }

  async function addVerse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/drag-race/rumix/verses", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ songCode: verseSongCode, queenId: verseQueenId, startSeconds: Number(verseStart), endSeconds: Number(verseEnd), lyrics: verseLyrics }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(errorMessage(result, "Non è stato possibile aggiungere il verso."));
      setVerseStart(""); setVerseEnd(""); setVerseLyrics(""); setMessage("Verso aggiunto al catalogo.");
      await loadCatalog();
    } catch (e) { setError(e instanceof Error ? e.message : "Errore durante il salvataggio."); }
    finally { setBusy(false); }
  }

  async function createSong(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/drag-race/rumix/songs", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ songCode, title: songTitle, versionLabel: songVersion, franchiseId: songFranchise, seasonId: songSeason, year: Number(songYear) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(errorMessage(result, "Non è stato possibile creare la canzone."));
      setSongCode(""); setSongTitle(""); setSongVersion("Versione 1"); setSongSeason("");
      setMessage("Canzone/versione creata. Ora puoi caricare il relativo MP3.");
      await loadCatalog();
    } catch (e) { setError(e instanceof Error ? e.message : "Errore durante la creazione."); }
    finally { setBusy(false); }
  }

  async function uploadAudio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      if (!audioFile || !selectedOwnerSong) throw new Error("Seleziona una canzone e un file MP3.");
      const signed = await fetch("/api/drag-race/rumix/audio/upload-url", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: audioFile.name, size: audioFile.size, authorized: audioAuthorized, songCode: selectedOwnerSong.song_code }),
      });
      const signedData = await signed.json();
      if (!signed.ok) throw new Error(errorMessage(signedData, "Impossibile preparare l'upload."));
      const put = await fetch(signedData.uploadUrl, { method: "PUT", headers: { "Content-Type": "audio/mpeg" }, body: audioFile });
      if (!put.ok) throw new Error("Cloudflare R2 ha rifiutato il caricamento. Verifica la configurazione CORS del bucket.");
      const confirmResponse = await fetch("/api/drag-race/rumix/audio/confirm", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ songId: signedData.songId, objectKey: signedData.objectKey, filename: signedData.filename }),
      });
      const confirmed = await confirmResponse.json();
      if (!confirmResponse.ok) throw new Error(errorMessage(confirmed, "Il file è stato caricato ma non è stato attivato."));
      setAudioFile(null); setAudioAuthorized(false);
      setMessage("Audio associato alla versione " + selectedOwnerSong.song_code + ".");
      await loadCatalog();
    } catch (e) { setError(e instanceof Error ? e.message : "Errore durante l'upload audio."); }
    finally { setBusy(false); }
  }

  async function reconcileR2Audio() {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/drag-race/rumix/audio/reconcile", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(errorMessage(result, "Riconciliazione R2 non riuscita."));
      setMessage("R2: " + result.linked + " MP3 associati, " + result.alreadyLinked + " già collegati. File non trovati: " + result.missing.length + "; corrispondenze ambigue: " + result.ambiguous.length + "; file non validi: " + result.invalid.length + ".");
      const details = [
        ...(result.ambiguous ?? []).map((item: {songCode:string;files:string[]}) => item.songCode + ": più file (" + item.files.join(", ") + ")"),
        ...(result.invalid ?? []).map((item: {songCode:string;reason:string}) => item.songCode + ": " + item.reason),
      ];
      if (details.length) setError(details.slice(0, 8).join(" · "));
      await loadCatalog();
    } catch (e) { setError(e instanceof Error ? e.message : "Errore durante l'associazione degli MP3 R2."); }
    finally { setBusy(false); }
  }

  async function importWorkbook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      if (!importFile) throw new Error("Seleziona il file Excel.");
      const form = new FormData(); form.set("file", importFile);
      const response = await fetch("/api/drag-race/rumix/import", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(errorMessage(result, "Importazione non riuscita."));
      setMessage("Import completato: " + result.createdSongs + " canzoni, " + result.createdVerses + " versi aggiunti, " + result.updatedVerses + " versi aggiornati. Errori: " + result.errorCount + ".");
      if (result.errors?.length) setError(result.errors.slice(0, 8).map((entry: {row:number;message:string}) => "Riga " + entry.row + ": " + entry.message).join(" · "));
      setImportFile(null);
      await loadCatalog();
    } catch (e) { setError(e instanceof Error ? e.message : "Errore durante l&apos;importazione."); }
    finally { setBusy(false); }
  }

  async function deleteVerse(id: string) {
    if (!window.confirm("Spostare questo verso nel cestino? Potrà essere recuperato dal database da un intervento OWNER.")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/drag-race/rumix/verses", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(errorMessage(result, "Eliminazione non riuscita."));
      setMessage("Verso spostato nel cestino.");
      await loadCatalog();
    } catch (e) { setError(e instanceof Error ? e.message : "Errore durante l'eliminazione."); }
    finally { setBusy(false); }
  }

  async function restoreVerse(id: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/drag-race/rumix/trash", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(errorMessage(result, "Ripristino non riuscito."));
      setMessage("Verso ripristinato nel catalogo.");
      await loadCatalog();
    } catch (e) { setError(e instanceof Error ? e.message : "Errore durante il ripristino."); }
    finally { setBusy(false); }
  }

  const activeItems = tab === "RUMIXES" ? filteredSongs : filteredVerses;
  const selectedCount = tab === "VERSES" ? selectedVerses.length : tab === "VOTY" ? selectedVoty.length : selectedSongs.length;
  const currentSelectedIds = tab === "VERSES" ? selectedVerses : tab === "VOTY" ? selectedVoty : selectedSongs;
  const currentSetter = tab === "VERSES" ? setSelectedVerses : tab === "VOTY" ? setSelectedVoty : setSelectedSongs;
  const visibleIds = activeItems.map((item) => item.id);

  return (
    <main className="drag-race-page rumix-page drag-race-pop-lalaparuza">
      <a className="drag-back" href="/drag-race">← Drag Race</a>
      <FranchiseBanner
        bannerId="drag-race-rumix"
        theme="drag"
        background="/images/banners/drag-race/dragrace_2.webp"
        title={<>Rumi<em>x.</em></>}
        description="Ascolta, riconosci e classifica le performance che hanno fatto la storia di Drag Race."
        characters={[{src:"/images/banners/drag-race/queens/morouli.webp"},{src:"/images/banners/drag-race/queens/untitled-design1.webp"}]}
      />

      <section className="drag-lala-section-head rumix-menu-heading">
        <div><span>CHOOSE YOUR RANKING</span><h2>Pick your <em>verse.</em></h2></div>
        <small>3 MENÙ · 4 MODALITÀ</small>
      </section>
      <section className="drag-lala-collectibles rumix-menu-cards" aria-label="Sezioni Rumix">
        {([
          {value:"VERSES",label:"Verses",eyebrow:"SING · RANK · REVEAL",description:"Seleziona e classifica i singoli versi delle Queen.",tone:"rose",icon:Music2},
          {value:"VOTY",label:"VOTY",eyebrow:"VERSE OF THE YEAR",description:"Raccogli i versi dell’anno e incorona la performance migliore.",tone:"violet",icon:Trophy},
          {value:"RUMIXES",label:"Rumixes",eyebrow:"THE COMPLETE SONGS",description:"Seleziona e classifica tutte le canzoni delle challenge Drag Race.",tone:"plum",icon:Disc3},
        ] as Array<{value:Tab;label:string;eyebrow:string;description:string;tone:string;icon:typeof Music2}>).map(({value,label,eyebrow,description,tone,icon:Icon})=>(
          <button
            type="button"
            key={value}
            className={`drag-lala-card drag-race-pop-card${expandedTab===value?" is-active":""}`}
            data-tone={tone}
            aria-expanded={expandedTab===value}
            aria-controls="rumix-builder"
            onClick={()=>{
              setExpandedTab(current=>current===value?null:value);
              setTab(value);
              setTitle(value==="VOTY"?"VOTY "+year:value==="RUMIXES"?"Rumixes":"Verses");
              setFranchiseFilter("");setSeasonFilter("");setQueenFilter("");setYearFilter("");setTypeFilter("Tutte");setSearch("");
            }}
          >
            <span className="drag-race-pop-card-top" aria-hidden="true"/>
            <span className="drag-race-pop-card-art" aria-hidden="true"><span className="drag-race-pop-card-halo"/><Icon size={66} strokeWidth={1.6}/><span className="drag-race-pop-card-star">✦</span></span>
            <span className="drag-race-pop-card-copy"><span className="drag-race-pop-card-eyebrow">{eyebrow}</span><h2>{label}</h2><p>{description}</p></span>
            <span className="drag-race-pop-card-status">{expandedTab===value?"CHIUDI IL MENU":"APRI IL MENU"} <ArrowUpRight size={15}/></span>
          </button>
        ))}
      </section>

      <div className="rumix-archive-link"><Link href="/drag-race/rumix/archive">Consulta l’archivio VOTY e Rumixes <ArrowRight size={14}/></Link></div>

      {expandedTab && <section id="rumix-builder" className="rumix-builder">
        <div className="rumix-builder-heading">
          <div><span className="rumix-section-kicker">BUILD YOUR RANKING</span><h2>{tab==="VERSES"?"Classifica Verses":tab==="VOTY"?"Verse of the Year":"Rumixes"}</h2></div>
          <span className="rumix-selection-count">{selectedCount} selezionati</span>
        </div>

        {tab==="VOTY" && <div className="rumix-year-picker"><label>Anno VOTY<select value={year} onChange={(e)=>{setYear(Number(e.target.value));setTitle("VOTY "+e.target.value);setVotySelection(null);}}>{Array.from(new Set([new Date().getFullYear(),...availableYears])).sort((a,b)=>b-a).map((value)=><option key={value} value={value}>{value}</option>)}</select></label><p>Tutti i versi delle stagioni iniziate in quest’anno, di ogni franchise. Puoi rimuovere i versi che non vuoi includere.</p></div>}

        <div className="rumix-filters">
          <label className="rumix-search"><Search size={16}/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Cerca Queen, canzone, stagione…"/></label>
          <label>Franchise<select value={franchiseFilter} onChange={(e)=>{setFranchiseFilter(e.target.value);setSeasonFilter("");}}><option value="">Tutti i franchise</option>{catalog.franchises.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Tipo stagione<select value={typeFilter} onChange={(e)=>setTypeFilter(e.target.value)}>{["Tutte","Regular","All Stars","Global All Stars","Vs the World","All Winners","Speciali"].map((item)=><option key={item} value={item}>{item}</option>)}</select></label>
          {tab!=="VOTY" && <label>Anno<select value={yearFilter} onChange={(e)=>setYearFilter(e.target.value)}><option value="">Tutti gli anni</option>{availableYears.map((value)=><option key={value} value={value}>{value}</option>)}</select></label>}
          <label>Stagione<select value={seasonFilter} onChange={(e)=>setSeasonFilter(e.target.value)}><option value="">Tutte le stagioni</option>{catalog.seasons.filter((item)=>!franchiseFilter||item.franchise_id===franchiseFilter).map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          {tab!=="RUMIXES" && <label>Queen<select value={queenFilter} onChange={(e)=>setQueenFilter(e.target.value)}><option value="">Tutte le Queen</option>{catalog.queens.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
        </div>

        <div className="rumix-selection-actions">
          <span>{loading?"Caricamento catalogo…":(tab==="RUMIXES"?filteredSongs.length:filteredVerses.length)+" risultati disponibili"}</span>
          <div>
            {tab==="RUMIXES" && <button type="button" className="rumix-text-action" onClick={()=>setSelectedSongs(catalog.songs.filter((song)=>song.audioAvailable).map((song)=>song.id))}>Aggiungi tutte</button>}
            <button type="button" className="rumix-text-action" onClick={()=>selectVisible(visibleIds,currentSetter,currentSelectedIds)}>Seleziona tutte</button>
            <button type="button" className="rumix-text-action" onClick={()=>deselectVisible(visibleIds,currentSetter,currentSelectedIds)}>Deseleziona visibili</button>
          </div>
        </div>

        <div className="rumix-item-list">
          {tab==="RUMIXES" ? filteredSongs.map((song)=><article className="rumix-item-row" key={song.id}>
            <input type="checkbox" checked={selectedSongs.includes(song.id)} onChange={()=>toggleSelection(song.id,selectedSongs,setSelectedSongs)} aria-label={"Seleziona "+song.title}/>
            <span className="rumix-item-icon"><Disc3 size={19}/></span>
            <div className="rumix-item-copy"><strong>{song.title}</strong><small>{song.song_code} · {song.version_label} · {song.franchise?.name} · {song.season?.name}</small></div>
            <MusicPreviewButton src={"/api/drag-race/rumix/audio?songId="+song.id} title={song.title}/>
          </article>) : filteredVerses.map((verse)=><article className="rumix-item-row" key={verse.id}>
            <input type="checkbox" checked={(tab==="VOTY"?selectedVoty:selectedVerses).includes(verse.id)} onChange={()=>toggleSelection(verse.id,tab==="VOTY"?selectedVoty:selectedVerses,tab==="VOTY"?setSelectedVoty:setSelectedVerses)} aria-label={"Seleziona verso di "+(verse.queen?.name??"Queen")} />
            {verse.queen?.image_url ? <span className="rumix-item-avatar" role="img" aria-label={verse.queen.name} style={{backgroundImage:"url("+verse.queen.image_url+")"}}/> : <span className="rumix-item-icon"><Music2 size={18}/></span>}
            <div className="rumix-item-copy"><strong>{verse.queen?.name} — {verse.song?.title}</strong><small>{verse.song?.song_code} · {verse.song?.version_label} · {verse.franchise?.name} · {verse.season?.name} · {Number(verse.start_seconds).toFixed(1)}–{Number(verse.end_seconds).toFixed(1)}s</small></div>
            <MusicPreviewButton src={"/api/drag-race/rumix/audio?verseId="+verse.id+"&start="+verse.start_seconds+"&end="+verse.end_seconds} title={verse.queen?.name??"Verso"}/>
          </article>)}
          {!loading && activeItems.length===0 && <div className="rumix-empty"><Headphones size={24}/><strong>Nessun elemento disponibile</strong><span>Prova a cambiare i filtri oppure verifica che le canzoni abbiano un audio caricato.</span></div>}
        </div>

        <div className="rumix-publish-controls">
          <label>Titolo del Renq<input value={title} onChange={(e)=>setTitle(e.target.value)} maxLength={80}/></label>
          <label>Visibilità<select value={visibility} onChange={(e)=>setVisibility(e.target.value as "reveal"|"live")}><option value="reveal">Reveal</option><option value="live">Live</option></select></label>
          <div className="rumix-mode-picker"><span>Modalità</span>{modeOptions.map((option)=><button type="button" key={option.value} className={mode===option.value?"is-active":""} onClick={()=>setMode(option.value)}>{option.label}</button>)}</div>
          <button type="button" className="rumix-create-button" onClick={()=>void createRanking()} disabled={busy||selectedCount===0}><span>{busy?"Preparazione…":"Crea Renq"}</span><ArrowRight size={17}/></button>
        </div>
      </section>}

      {(message||error) && <div className={error?"rumix-feedback is-error":"rumix-feedback"}>{error||message}</div>}

      {isStaff && <section className="rumix-admin">
        <button type="button" className="rumix-admin-toggle" onClick={()=>setAdminOpen((value)=>!value)}><span><UploadCloud size={18}/> Gestione catalogo Rumix</span>{adminOpen?<ChevronUp/>:<ChevronDown/>}</button>
        {adminOpen && <div className="rumix-admin-content">
          <div className="rumix-admin-section">
            <div className="rumix-admin-title"><h3>Aggiungi un verso</h3><span>ADMIN · OWNER</span></div>
            <form className="rumix-form-grid" onSubmit={addVerse}>
              <label>ID CANZONE<select value={verseSongCode} onChange={(e)=>{setVerseSongCode(e.target.value);setVerseQueenId("");}} required><option value="">Seleziona canzone/versione</option>{catalog.songs.map((song)=><option key={song.id} value={song.song_code}>{song.song_code} · {song.title} ({song.version_label})</option>)}</select></label>
              <label>Queen<select value={verseQueenId} onChange={(e)=>setVerseQueenId(e.target.value)} required disabled={!selectedSong}><option value="">Seleziona Queen</option>{eligibleQueens.map((queen)=><option key={queen.id} value={queen.id}>{queen.name}</option>)}</select></label>
              <label>Canzone<input value={selectedSong?.title??""} readOnly/></label>
              <label>Anno<input value={selectedSong?.year??""} readOnly/></label>
              <label>Franchise<input value={selectedSong?.franchise?.name??""} readOnly/></label>
              <label>Stagione<input value={selectedSong?.season?.name??""} readOnly/></label>
              <label>Inizio verso (secondi)<input type="number" min="0" step="0.1" value={verseStart} onChange={(e)=>setVerseStart(e.target.value)} required/></label>
              <label>Fine verso (secondi)<input type="number" min="0.1" step="0.1" value={verseEnd} onChange={(e)=>setVerseEnd(e.target.value)} required/></label>
              <p className="rumix-form-note rumix-full-field">Se una Queen ha più parti nella stessa canzone, inserisci un solo verso e raccogli tutte le lyrics nello stesso campo. Inizio e fine indicano la prima parte da riprodurre.</p>
              <label className="rumix-full-field">Lyrics verso<textarea rows={3} value={verseLyrics} onChange={(e)=>setVerseLyrics(e.target.value)} maxLength={5000} required/></label>
              <label>ID VERSO<input value="Generato automaticamente al salvataggio" readOnly/></label>
              <button type="submit" className="rumix-admin-submit" disabled={busy||!selectedSong}>Aggiungi verso <Plus size={16}/></button>
            </form>
          </div>

          {isOwner && <>
            <div className="rumix-admin-section">
              <div className="rumix-admin-title"><h3>Catalogo canzoni e versioni</h3><span>OWNER</span></div>
              <form className="rumix-form-grid" onSubmit={createSong}>
                <label>ID CANZONE<input value={songCode} onChange={(e)=>setSongCode(e.target.value.toUpperCase())} placeholder="BDE_V1" required/></label>
                <label>Canzone<input value={songTitle} onChange={(e)=>setSongTitle(e.target.value)} required/></label>
                <label>Versione<input value={songVersion} onChange={(e)=>setSongVersion(e.target.value)} required/></label>
                <label>Franchise<select value={songFranchise} onChange={(e)=>{setSongFranchise(e.target.value);setSongSeason("");}} required><option value="">Seleziona franchise</option>{catalog.franchises.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label>Stagione<select value={songSeason} onChange={(e)=>{setSongSeason(e.target.value);const found=catalog.seasons.find((item)=>item.id===e.target.value);if(found?.year)setSongYear(String(found.year));}} required disabled={!songFranchise}><option value="">Seleziona stagione</option>{seasonsForSongFranchise.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label>Anno<input type="number" min="1900" max="2100" value={songYear} onChange={(e)=>setSongYear(e.target.value)} required/></label>
                <button type="submit" className="rumix-admin-submit" disabled={busy}>Crea canzone/versione <Plus size={16}/></button>
              </form>
            </div>

            <div className="rumix-admin-section">
              <div className="rumix-admin-title"><h3>Caricamento audio proprietario</h3><span>CLOUDFLARE R2 · OWNER</span></div>
              <form className="rumix-form-grid" onSubmit={uploadAudio}>
                <label>Canzone/versione<select value={uploadSongId} onChange={(e)=>setUploadSongId(e.target.value)} required><option value="">Seleziona canzone</option>{catalog.songs.map((song)=><option key={song.id} value={song.id}>{song.song_code} · {song.title} · {song.audioAvailable?"Audio presente":"Audio assente"}</option>)}</select></label>
                <label>File MP3<input type="file" accept=".mp3,audio/mpeg" onChange={(e)=>setAudioFile(e.target.files?.[0]??null)} required/></label>
                <label className="rumix-full-field rumix-consent"><input type="checkbox" checked={audioAuthorized} onChange={(e)=>setAudioAuthorized(e.target.checked)}/> Confermo di possedere i diritti o l&apos;autorizzazione necessaria per archiviare e riprodurre questo file audio.</label>
                <button type="submit" className="rumix-admin-submit" disabled={busy||!audioFile||!uploadSongId||!audioAuthorized}>Carica e associa audio <UploadCloud size={16}/></button>
              </form>
              <p className="rumix-admin-note">Nome file: CODICE-Nomecanzone.mp3. Massimo 50 MB. I file già presenti su R2 possono essere associati automaticamente tramite il codice iniziale.</p>
              <button type="button" className="rumix-admin-submit" onClick={()=>void reconcileR2Audio()} disabled={busy}>
                <Headphones size={16}/> Associa MP3 già presenti su R2
              </button>
            </div>

            <div className="rumix-admin-section">
              <div className="rumix-admin-title"><h3>Importazione ed esportazione Excel</h3><span>OWNER</span></div>
              <div className="rumix-workbook-actions">
                <a href="/api/drag-race/rumix/workbook"><FileSpreadsheet size={16}/> Scarica Excel aggiornato</a>
                <a href="/api/drag-race/rumix/workbook?template=1"><FileSpreadsheet size={16}/> Scarica template vuoto</a>
              </div>
              <form className="rumix-import-form" onSubmit={importWorkbook}>
                <label>Importa workbook compilato<input type="file" accept=".xlsx" onChange={(e)=>setImportFile(e.target.files?.[0]??null)} required/></label>
                <button type="submit" className="rumix-admin-submit" disabled={busy||!importFile}>Importa e aggiorna catalogo</button>
              </form>
              <p className="rumix-admin-note">Ogni riga rappresenta un verso. Le righe mancanti non cancellano dati: l&apos;import aggiorna o aggiunge soltanto i record identificati. Le righe con ID VERSO valorizzato vengono aggiornate.</p>
            </div>

            <div className="rumix-admin-section">
              <div className="rumix-admin-title"><h3>Versi registrati</h3><span>{catalog.verses.length} ATTIVI</span></div>
              <div className="rumix-admin-verse-list">{catalog.verses.map((verse)=><div className="rumix-admin-verse" key={verse.id}><div><strong>{verse.queen?.name} — {verse.song?.title}</strong><small>{verse.song?.song_code} · {verse.season?.name} · {verse.start_seconds}s–{verse.end_seconds}s</small></div><button type="button" onClick={()=>void deleteVerse(verse.id)} disabled={busy} aria-label="Sposta verso nel cestino"><Trash2 size={16}/></button></div>)}</div>
              <div className="rumix-admin-title rumix-trash-title"><h3>Cestino versi</h3><span>{deletedVerses.length} ELIMINATI</span></div>
              {deletedVerses.length ? <div className="rumix-admin-verse-list">{deletedVerses.map((verse)=><div className="rumix-admin-verse" key={verse.id}><div><strong>{verse.queen?.name} — {verse.song?.title}</strong><small>{verse.song?.song_code} · {verse.start_seconds}s–{verse.end_seconds}s · eliminato {new Date(verse.deleted_at).toLocaleDateString("it-IT")}</small></div><button type="button" onClick={()=>void restoreVerse(verse.id)} disabled={busy} aria-label="Ripristina verso"><RotateCcw size={16}/></button></div>)}</div> : <p className="rumix-admin-note">Il cestino è vuoto.</p>}
            </div>
          </>}
        </div>}
      </section>}

      {loading && <div className="rumix-loading">Caricamento catalogo…</div>}
    </main>
  );
}
