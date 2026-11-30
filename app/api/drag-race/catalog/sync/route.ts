import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readDragRaceWorkbook, normalizeCatalogImageUrl, normalizeCatalogName } from "@/lib/drag-race/xlsx-reader";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RawRow = Record<string, unknown>;
type StagedRow = {
  sync_run_id: string;
  sheet_name: "Catalogo" | "Poster" | "Franchise";
  row_number: number;
  raw_data: RawRow;
  normalized_key: string | null;
  status: "VALID" | "INVALID";
  validation_errors: string[];
};

const EXPECTED: Record<string, string[]> = {
  Catalogo: ["Franchise", "Stagione", "Nome queen", "Placement finale", "Immagine"],
  Poster: ["Franchise", "Stagione", "Immagine"],
  Franchise: ["Franchise", "Immagine"],
};

function text(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

function toRecords(sheet: { rows: unknown[][] }, sheetName: keyof typeof EXPECTED) {
  const headers = (sheet.rows[0] ?? []).map(text);
  const expected = EXPECTED[sheetName];
  if (headers.length < expected.length || expected.some((header, index) => headers[index] !== header)) {
    throw new Error(`Intestazioni non valide nel foglio ${sheetName}. Attese: ${expected.join(", ")}.`);
  }
  return sheet.rows.slice(1).flatMap((values, index) => {
    if (!values.some((value) => text(value) !== "")) return [];
    const row: RawRow = {};
    expected.forEach((header, column) => { row[header] = values[column] ?? null; });
    if(sheetName==="Franchise"){
      ["Codice Paese","Paese","Bandiera"].forEach((header,offset)=>{
        if(headers[expected.length+offset]===header)row[header]=values[expected.length+offset]??null;
      });
    }
    row._sourceRow = index + 2;
    return [row];
  });
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch { return false; }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Autenticazione richiesta." }, { status: 401 });

  const { data: profile } = await supabase.from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  if (profile?.status !== "APPROVED" || !["OWNER", "ADMIN"].includes(String(profile.role))) {
    return NextResponse.json({ error: "Operazione riservata a OWNER e ADMIN approvati." }, { status: 403 });
  }
  const { count: initializedFranchises, error: catalogStateError } = await supabase.from("drag_race_catalog_franchises").select("id",{count:"exact",head:true});
  if (catalogStateError) return NextResponse.json({error:"Impossibile verificare lo stato del catalogo."},{status:500});
  if ((initializedFranchises??0)>0) return NextResponse.json({error:"Il catalogo è già inizializzato. Per aggiungere franchise o stagioni usa il pannello «Aggiungi franchise o stagione»: aggiorna il workbook in modo incrementale senza reimportare o duplicare i dati esistenti."},{status:409});

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Seleziona un file Excel .xlsx." }, { status: 400 });
  if (!file.name.toLowerCase().endsWith(".xlsx") || file.size < 100 || file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Il file deve essere un .xlsx valido, di dimensione massima 5 MB." }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const checksum = createHash("sha256").update(bytes).digest("hex");
  const sourceVersion = `catalog-excel-${checksum.slice(0, 12)}`;
  const storagePath = `catalog/${checksum}.xlsx`;

  let sheets;
  try {
    sheets = readDragRaceWorkbook(bytes);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Workbook XLSX non valido." }, { status: 400 });
  }
  const byName = new Map(sheets.map((sheet) => [sheet.name, sheet]));
  for (const required of Object.keys(EXPECTED)) {
    if (!byName.has(required)) return NextResponse.json({ error: `Manca il foglio ${required}.` }, { status: 400 });
  }

  const catalog = toRecords(byName.get("Catalogo")!, "Catalogo");
  const posters = toRecords(byName.get("Poster")!, "Poster");
  const franchises = toRecords(byName.get("Franchise")!, "Franchise");
  if (catalog.length > 5000 || posters.length > 500 || franchises.length > 100) {
    return NextResponse.json({ error: "Il workbook supera i limiti di record previsti." }, { status: 400 });
  }
  if (catalog.length === 0 || posters.length === 0 || franchises.length === 0) {
    return NextResponse.json({ error: "Uno o più fogli non contengono record." }, { status: 400 });
  }

  const { data: existing } = await supabase.from("drag_race_catalog_sync_runs")
    .select("id,status,franchise_count,season_count,queen_count,participation_count,duplicate_count")
    .eq("idempotency_key", checksum).maybeSingle();
  if (existing) {
    const { data: archived } = await supabase.from("drag_race_catalog_workbooks").select("id").eq("version", sourceVersion).maybeSingle();
    if (!archived) {
      const { error: reuploadError } = await supabase.storage.from("drag-race-archives").upload(storagePath, bytes, {
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", upsert: true, cacheControl: "3600",
      });
      if (reuploadError) return NextResponse.json({ error: "Il workbook è già in staging ma non è stato possibile archiviarne il file: " + reuploadError.message }, { status: 502 });
      const { error: archiveRowError } = await supabase.from("drag_race_catalog_workbooks").insert({
        version: sourceVersion, file_name: file.name, storage_path: storagePath, file_checksum: checksum,
        sync_run_id: existing.id, uploaded_by: user.id,
      });
      if (archiveRowError) return NextResponse.json({ error: "File archiviato ma registro workbook non aggiornato: " + archiveRowError.message }, { status: 502 });
    }
    return NextResponse.json({ ok: true, alreadyStaged: true, workbookArchived: true, run: existing });
  }

  const { error: uploadError } = await supabase.storage.from("drag-race-archives").upload(storagePath, bytes, {
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    upsert: true,
    cacheControl: "3600",
  });
  if (uploadError) return NextResponse.json({ error: "Non è stato possibile archiviare il workbook: " + uploadError.message }, { status: 502 });

  const franchiseNames = new Set(franchises.map((row) => normalizeCatalogName(row.Franchise)));
  const catalogNames = new Set(catalog.map((row) => normalizeCatalogName(row.Franchise)));
  const posterNames = new Set(posters.map((row) => normalizeCatalogName(row.Franchise)));
  const franchiseMismatch = {
    catalog: [...new Set(catalog.map((row) => text(row.Franchise)))].filter((name) => !franchiseNames.has(normalizeCatalogName(name)) || !posterNames.has(normalizeCatalogName(name))),
    franchiseSheet: [...new Set(franchises.map((row) => text(row.Franchise)))].filter((name) => !catalogNames.has(normalizeCatalogName(name))),
    posterSheet: [...new Set(posters.map((row) => text(row.Franchise)))].filter((name) => !catalogNames.has(normalizeCatalogName(name))),
  };
  const hasFranchiseMismatch = franchiseMismatch.catalog.length + franchiseMismatch.franchiseSheet.length + franchiseMismatch.posterSheet.length > 0;

  const queenAppearances = new Map<string, RawRow[]>();
  for (const row of catalog) {
    const key = normalizeCatalogName(row["Nome queen"]);
    if (!key) continue;
    const group = queenAppearances.get(key) ?? [];
    group.push(row);
    queenAppearances.set(key, group);
  }
  const repeatedQueens = [...queenAppearances.entries()].filter(([, rows]) => rows.length > 1);

  const rowPayload: StagedRow[] = [];
  const addRows = (sheetName: StagedRow["sheet_name"], rows: RawRow[], keyOf: (row: RawRow) => string | null, imageField?: string) => {
    for (const row of rows) {
      const errors: string[] = [];
      if (imageField) {
        const original = text(row[imageField]);
        const normalized = normalizeCatalogImageUrl(original);
        if (!normalized || !isValidHttpUrl(normalized)) errors.push("IMAGE_URL_INVALID_OR_MISSING");
        else {
          row._originalImageUrl = original;
          row[imageField] = normalized;
          row._imageValidation = "PENDING_REACHABILITY_AND_CONTENT_TYPE";
        }
      }
      const requiredFields = sheetName === "Catalogo"
        ? ["Franchise", "Stagione", "Nome queen", "Placement finale"]
        : sheetName === "Poster" ? ["Franchise", "Stagione"] : ["Franchise"];
      if (requiredFields.some((field) => !text(row[field]))) errors.push("REQUIRED_FIELD_MISSING");
      rowPayload.push({
        sync_run_id: "",
        sheet_name: sheetName,
        row_number: Number(row._sourceRow),
        raw_data: row,
        normalized_key: keyOf(row),
        status: errors.length ? "INVALID" : "VALID",
        validation_errors: errors,
      });
    }
  };
  addRows("Catalogo", catalog, (row) => `${normalizeCatalogName(row.Franchise)}|${text(row.Stagione)}|${normalizeCatalogName(row["Nome queen"])}`, "Immagine");
  addRows("Poster", posters, (row) => `${normalizeCatalogName(row.Franchise)}|${text(row.Stagione)}`, "Immagine");
  addRows("Franchise", franchises, (row) => normalizeCatalogName(row.Franchise), "Immagine");

  const missingPosterRows = posters.filter((row) => !text(row.Immagine));
  const reviewCount = repeatedQueens.length + (hasFranchiseMismatch ? 1 : 0) + missingPosterRows.length;
  const { data: run, error: runError } = await supabase.from("drag_race_catalog_sync_runs").insert({
    idempotency_key: checksum,
    file_name: file.name,
    file_checksum: checksum,
    source_version: sourceVersion,
    status: "VALIDATING",
    franchise_count: franchises.length,
    season_count: posters.length,
    queen_count: queenAppearances.size,
    participation_count: catalog.length,
    duplicate_count: reviewCount,
    error_count: rowPayload.filter((row) => row.status === "INVALID").length,
    actor_id: user.id,
  }).select("id").single();
  if (runError || !run) return NextResponse.json({ error: "Impossibile creare il registro di importazione: " + runError?.message }, { status: 500 });

  try {
    const staged = rowPayload.map((row) => ({ ...row, sync_run_id: run.id }));
    for (let offset = 0; offset < staged.length; offset += 100) {
      const { error } = await supabase.from("drag_race_catalog_import_rows").insert(staged.slice(offset, offset + 100));
      if (error) throw new Error(error.message);
    }

    const reviews = [
      ...repeatedQueens.map(([key, rows]) => ({
        sync_run_id: run.id,
        entity_type: "QUEEN",
        candidate_key: key,
        records: { kind: "repeated_name_identity_review", appearances: rows.map((row) => ({
          source_row: row._sourceRow, franchise: row.Franchise, season: row.Stagione,
          name: row["Nome queen"], image_url: row.Immagine,
        })) },
      })),
      ...(hasFranchiseMismatch ? [{
        sync_run_id: run.id,
        entity_type: "FRANCHISE",
        candidate_key: "franchise-sheet-name-reconciliation",
        records: { kind: "franchise_name_reconciliation", ...franchiseMismatch },
      }] : []),
      ...missingPosterRows.map((row) => ({
        sync_run_id: run.id,
        entity_type: "SEASON",
        candidate_key: `${normalizeCatalogName(row.Franchise)}|${text(row.Stagione)}`,
        records: { kind: "missing_season_poster", franchise: row.Franchise, season: row.Stagione, source_row: row._sourceRow },
      })),
    ];
    for (let offset = 0; offset < reviews.length; offset += 100) {
      const { error } = await supabase.from("drag_race_catalog_duplicate_reviews").insert(reviews.slice(offset, offset + 100));
      if (error) throw new Error(error.message);
    }

    const { error: workbookError } = await supabase.from("drag_race_catalog_workbooks").insert({
      version: sourceVersion,
      file_name: file.name,
      storage_path: storagePath,
      file_checksum: checksum,
      sync_run_id: run.id,
      uploaded_by: user.id,
    });
    if (workbookError) throw new Error(workbookError.message);

    const { error: updateError } = await supabase.from("drag_race_catalog_sync_runs").update({
      status: "NEEDS_REVIEW",
      completed_at: new Date().toISOString(),
      error_details: [
        { code: "IDENTITY_MATCH_REVIEW", count: repeatedQueens.length },
        { code: "FRANCHISE_NAME_RECONCILIATION", count: hasFranchiseMismatch ? 1 : 0 },
        { code: "MISSING_POSTER", count: missingPosterRows.length },
      ],
    }).eq("id", run.id);
    if (updateError) throw new Error(updateError.message);

    return NextResponse.json({
      ok: true,
      runId: run.id,
      status: "NEEDS_REVIEW",
      counts: { franchises: franchises.length, seasons: posters.length, queens: queenAppearances.size, participations: catalog.length,
        repeatedQueenNames: repeatedQueens.length, franchiseNameReviews: hasFranchiseMismatch ? 1 : 0, missingPosters: missingPosterRows.length,
        invalidRows: rowPayload.filter((row) => row.status === "INVALID").length },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Errore di staging";
    await supabase.from("drag_race_catalog_sync_runs").update({
      status: "PARTIAL",
      error_count: rowPayload.length,
      error_details: [{ code: "STAGING_FAILED", message }],
    }).eq("id", run.id);
    return NextResponse.json({ error: "Importazione parziale: " + message, runId: run.id }, { status: 502 });
  }
}

