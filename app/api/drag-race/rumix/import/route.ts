import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";
import { normalizeCatalogName, readDragRaceWorkbook } from "@/lib/drag-race/xlsx-reader";
import { fetchAllRows } from "@/lib/drag-race/rumix-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function clean(value: unknown) { return String(value ?? "").trim(); }
function headerKey(value: unknown) { return normalizeCatalogName(clean(value)).replace(/[^a-z0-9]+/g, ""); }
function asNumber(value: unknown) {
  if (typeof value === "number") return value;
  const parsed = Number(String(value ?? "").trim().replace(",", "."));
  return Number.isFinite(parsed) ? parsed : NaN;
}
function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function POST(request: Request) {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Seleziona un file Excel .xlsx." }, { status: 400 });
  if (!file.name.toLowerCase().endsWith(".xlsx") || file.size > 20 * 1024 * 1024) {
    return NextResponse.json({ error: "Il file deve essere XLSX e non superare 20 MB." }, { status: 400 });
  }

  let sheetRows: unknown[][];
  try {
    const sheets = readDragRaceWorkbook(new Uint8Array(await file.arrayBuffer()));
    const sheet = sheets.find((entry) => headerKey(entry.name) === "verses") ?? sheets[0];
    if (!sheet) throw new Error("Il workbook non contiene fogli leggibili.");
    sheetRows = sheet.rows;
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Workbook non leggibile." }, { status: 400 });
  }

  const headerRow = sheetRows[0] ?? [];
  const headers = new Map(headerRow.map((value, index) => [headerKey(value), index]));
  const aliases: Record<string, string[]> = {
    songCode: ["idcanzone"], queen: ["queen"], song: ["canzone"], year: ["anno"],
    franchise: ["franchise"], season: ["stagione"],
    start: ["inizioversosecondi", "inizioverso"], end: ["fineversosecondi", "fineverso"],
    lyrics: ["lyricsverso", "lyrics"], verseId: ["idverso", "idversogestitodalsistema"],
  };
  const indexFor = (key: string) => aliases[key].map((alias) => headers.get(alias)).find((index) => index !== undefined);
  const indexes = Object.fromEntries(Object.keys(aliases).map((key) => [key, indexFor(key)])) as Record<string, number | undefined>;
  const required = ["songCode", "queen", "song", "year", "franchise", "season"];
  const missing = required.filter((key) => indexes[key] === undefined);
  if (missing.length) return NextResponse.json({ error: "Colonne mancanti: " + missing.join(", ") }, { status: 400 });

  let franchises: Array<{ id: string; name: string }>;
  let seasons: Array<{ id: string; name: string; season_number: number | null; year: number | null; franchise_id: string }>;
  let queens: Array<{ id: string; name: string; aliases: string[] | null }>;
  let participations: Set<string>;
  let existingSongs: Map<string, { id: string; song_code: string; title: string; version_label: string; franchise_id: string; season_id: string; year: number }>;
  try {
    const [franchiseRows, seasonRows, queenRows, participationRows, songRows] = await Promise.all([
      fetchAllRows((from,to)=>supabase.from("drag_race_catalog_franchises").select("id,name").order("name").range(from,to)),
      fetchAllRows((from,to)=>supabase.from("drag_race_catalog_seasons").select("id,name,season_number,year,franchise_id").range(from,to)),
      fetchAllRows((from,to)=>supabase.from("drag_race_catalog_queens").select("id,name,aliases,identity_status").eq("identity_status","VERIFIED").range(from,to)),
      fetchAllRows((from,to)=>supabase.from("drag_race_catalog_participations").select("queen_id,season_id").range(from,to)),
      fetchAllRows((from,to)=>supabase.from("drag_race_rumix_songs").select("id,song_code,title,version_label,franchise_id,season_id,year").is("deleted_at",null).range(from,to)),
    ]);
    franchises = franchiseRows;
    seasons = seasonRows;
    queens = queenRows;
    participations = new Set(participationRows.map((row) => row.queen_id + ":" + row.season_id));
    existingSongs = new Map(songRows.map((song) => [song.song_code, song]));
  } catch {
    return NextResponse.json({ error: "Impossibile leggere i cataloghi di riferimento." }, { status: 500 });
  }

  const errors: Array<{ row: number; message: string }> = [];
  const songRows = new Map<string, { song_code: string; title: string; version_label: string; franchise_id: string; season_id: string; year: number }>();
  const verseRows: Array<{ song_code: string; queen_id: string; start_seconds: number; end_seconds: number; lyrics: string; verse_id: string | null }> = [];
  const seenVerseKeys = new Set<string>();
  let skippedRows = 0;

  for (let rowIndex = 1; rowIndex < sheetRows.length; rowIndex++) {
    const row = sheetRows[rowIndex] ?? [];
    if (!row.some((value) => clean(value))) continue;
    const rowNumber = rowIndex + 1;
    const value = (key: string) => indexes[key] === undefined ? "" : clean(row[indexes[key]!]);
    try {
      const startValue = value("start");
      const endValue = value("end");
      // A row without either timestamp is intentionally excluded from the import.
      if (!startValue || !endValue) {
        skippedRows++;
        continue;
      }

      const songCode = value("songCode").toUpperCase();
      const queenName = value("queen");
      const songTitle = value("song");
      const year = asNumber(row[indexes.year!]);
      const franchiseName = value("franchise");
      const seasonName = value("season");
      const startSeconds = asNumber(startValue);
      const endSeconds = asNumber(endValue);
      const lyrics = value("lyrics");
      const verseId = value("verseId");

      if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(songCode)) throw new Error("ID CANZONE non valido.");
      if (!songTitle || !queenName) throw new Error("Queen e Canzone sono obbligatori.");
      if (!Number.isInteger(year) || year < 1900 || year > 2100) throw new Error("Anno non valido.");
      if (!Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || startSeconds < 0 || endSeconds <= startSeconds) throw new Error("Intervallo iniziale/finale non valido.");
      if (lyrics.length > 5000) throw new Error("Lyrics verso supera 5.000 caratteri.");
      if (verseId && !isUuid(verseId)) throw new Error("ID VERSO deve essere un UUID generato da Renqd.");

      const franchise = franchises.find((item) => normalizeCatalogName(item.name) === normalizeCatalogName(franchiseName));
      if (!franchise) throw new Error("Franchise non riconosciuto nel catalogo.");
      const seasonCandidates = seasons.filter((item) => item.franchise_id === franchise.id);
      const season = seasonCandidates.find((item) => normalizeCatalogName(item.name) === normalizeCatalogName(seasonName))
        ?? seasonCandidates.find((item) => String(item.season_number) === seasonName.replace(/[^0-9]/g, "") && seasonName.replace(/[^0-9]/g, "") !== "");
      if (!season) throw new Error("Stagione non riconosciuta per il franchise indicato.");
      if (season.year && Number(season.year) !== year) throw new Error("Anno non coerente con l'anno di inizio della stagione nel catalogo.");

      const queen = queens.find((item) => normalizeCatalogName(item.name) === normalizeCatalogName(queenName)
        || (item.aliases ?? []).some((alias) => normalizeCatalogName(alias) === normalizeCatalogName(queenName)));
      if (!queen) throw new Error("Queen non riconosciuta o non verificata nel catalogo.");
      if (!participations.has(queen.id + ":" + season.id)) throw new Error("La Queen non risulta nel cast della stagione selezionata.");

      const verseKey = songCode + ":" + queen.id;
      if (seenVerseKeys.has(verseKey)) throw new Error("Il file contiene più righe per la stessa Queen e canzone. Unisci tutte le parti in un solo verso; i timestamp indicano la prima parte.");
      seenVerseKeys.add(verseKey);

      const versionMatch = songCode.match(/(?:^|[_-])V(\d+)$/i);
      const versionLabel = versionMatch ? "Versione " + versionMatch[1] : "Versione 1";
      const previousSongRow = songRows.get(songCode);
      if (previousSongRow && (previousSongRow.title !== songTitle || previousSongRow.year !== year || previousSongRow.franchise_id !== franchise.id || previousSongRow.season_id !== season.id)) {
        throw new Error("Lo stesso ID CANZONE è associato a dati diversi in più righe.");
      }
      const existingSong = existingSongs.get(songCode);
      if (existingSong && (existingSong.franchise_id !== franchise.id || existingSong.season_id !== season.id || Number(existingSong.year) !== year)) {
        throw new Error("ID CANZONE già presente ma collegato a un franchise, stagione o anno diverso.");
      }
      songRows.set(songCode, { song_code: songCode, title: songTitle, version_label: versionLabel, franchise_id: franchise.id, season_id: season.id, year });
      verseRows.push({ song_code: songCode, queen_id: queen.id, start_seconds: startSeconds, end_seconds: endSeconds, lyrics, verse_id: verseId || null });
    } catch (error) {
      errors.push({ row: rowNumber, message: error instanceof Error ? error.message : "Errore non identificato." });
    }
  }

  if (errors.length) {
    return NextResponse.json({ ok: false, createdSongs: 0, updatedSongs: 0, createdVerses: 0, updatedVerses: 0, skippedRows, errorCount: errors.length, errors: errors.slice(0, 100), message: "Import non applicato: correggi le righe indicate e riprova." });
  }
  try {
    const { data, error } = await supabase.rpc("drag_race_rumix_apply_import", {
      p_songs: Array.from(songRows.values()),
      p_verses: verseRows,
    });
    if (error) throw new Error(error.message);
    const counts = (data ?? {}) as Record<string, number>;
    return NextResponse.json({ ok: true, createdSongs: counts.createdSongs ?? 0, updatedSongs: counts.updatedSongs ?? 0, createdVerses: counts.createdVerses ?? 0, updatedVerses: counts.updatedVerses ?? 0, skippedRows, errorCount: 0, errors: [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Import transazionale non riuscito." }, { status: 500 });
  }
}
