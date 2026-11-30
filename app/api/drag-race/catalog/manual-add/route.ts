import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { appendDragRaceWorkbookRows } from "@/lib/drag-race/xlsx-writer";
import { normalizeCatalogImageUrl, normalizeCatalogName, readDragRaceWorkbook } from "@/lib/drag-race/xlsx-reader";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type QueenInput = { name?: unknown; imageUrl?: unknown };
type ManualBody = {
  kind?: "NEW_FRANCHISE" | "NEW_SEASON";
  franchiseId?: string;
  franchiseName?: string;
  franchiseImageUrl?: string;
  countryCode?: string;
  seasonNumber?: number | string;
  posterUrl?: string;
  queens?: QueenInput[];
};

const COUNTRIES: Record<string,{name:string;flag:string}> = {
  US:{name:"United States",flag:"🇺🇸"},GB:{name:"United Kingdom",flag:"🇬🇧"},CA:{name:"Canada",flag:"🇨🇦"},
  AU:{name:"Australia",flag:"🇦🇺"},NZ:{name:"New Zealand",flag:"🇳🇿"},DE:{name:"Germany",flag:"🇩🇪"},
  FR:{name:"France",flag:"🇫🇷"},NL:{name:"Netherlands",flag:"🇳🇱"},BE:{name:"Belgium",flag:"🇧🇪"},
  SE:{name:"Sweden",flag:"🇸🇪"},ES:{name:"Spain",flag:"🇪🇸"},IT:{name:"Italy",flag:"🇮🇹"},
  BR:{name:"Brazil",flag:"🇧🇷"},MX:{name:"Mexico",flag:"🇲🇽"},TH:{name:"Thailand",flag:"🇹🇭"},
  PH:{name:"Philippines",flag:"🇵🇭"},JP:{name:"Japan",flag:"🇯🇵"},KR:{name:"South Korea",flag:"🇰🇷"},
  IN:{name:"India",flag:"🇮🇳"},ZA:{name:"South Africa",flag:"🇿🇦"},TW:{name:"Taiwan",flag:"🇹🇼"},
  AR:{name:"Argentina",flag:"🇦🇷"},CL:{name:"Chile",flag:"🇨🇱"},PL:{name:"Poland",flag:"🇵🇱"},PT:{name:"Portugal",flag:"🇵🇹"},
};

function inferCountry(name: string): string {
  const value = normalizeCatalogName(name);
  if (value.includes("canada")) return "CA";
  if (value.includes("united kingdom") || value.includes(" uk") || value.includes("britain")) return "GB";
  if (value.includes("down under")) return "AU";
  if (value.includes("germany")) return "DE";
  if (value.includes("france")) return "FR";
  if (value.includes("holland")) return "NL";
  if (value.includes("belgique") || value.includes("belgium")) return "BE";
  if (value.includes("sverige") || value.includes("sweden")) return "SE";
  if (value.includes("españa") || value.includes("espana") || value.includes("spain")) return "ES";
  if (value.includes("italia") || value.includes("italy")) return "IT";
  if (value.includes("brasil") || value.includes("brazil")) return "BR";
  if (value.includes("méxico") || value.includes("mexico")) return "MX";
  if (value.includes("thailand")) return "TH";
  if (value.includes("philippines")) return "PH";
  if (value.includes("japan")) return "JP";
  if (value.includes("korea")) return "KR";
  if (value.includes("india")) return "IN";
  if (value.includes("south africa")) return "ZA";
  if (value.includes("taiwan")) return "TW";
  if (value.includes("argentina")) return "AR";
  if (value.includes("chile")) return "CL";
  if (value.includes("poland")) return "PL";
  if (value.includes("portugal")) return "PT";
  if (value.includes("rupaul") || value.endsWith(" us")) return "US";
  return "";
}

function imageUrl(value: unknown, label: string): string {
  const normalized = normalizeCatalogImageUrl(value);
  if (!normalized || normalized.length > 2048) throw new Error(label + ": URL immagine non valido.");
  let parsed: URL;
  try { parsed = new URL(normalized); } catch { throw new Error(label + ": URL immagine non valido."); }
  if (parsed.protocol !== "https:" || ["localhost","127.0.0.1","0.0.0.0"].includes(parsed.hostname) || parsed.hostname.endsWith(".local")) {
    throw new Error(label + ": usa un URL HTTPS pubblico.");
  }
  return normalized;
}

async function verifyImageUrl(value: unknown, label: string): Promise<string> {
  const normalized = imageUrl(value,label);
  let response: Response;
  try {
    response = await fetch(normalized,{method:"HEAD",headers:{"User-Agent":"Mozilla/5.0 (compatible; RenqdCatalog/1.0; +https://renqd.app)"},redirect:"follow",signal:AbortSignal.timeout(7000)});
    const headType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (response.ok && headType.startsWith("image/")) {
      const finalHeadUrl=response.url||normalized;
      if(new URL(finalHeadUrl).protocol!=="https:")throw new Error(label+": redirect non sicuro.");
      return normalizeCatalogImageUrl(finalHeadUrl) ?? normalized;
    }
    if (![403,405,501].includes(response.status) && response.ok) {
      throw new Error(label + ": il collegamento non restituisce un contenuto immagine.");
    }
    response = await fetch(normalized,{method:"GET",headers:{Range:"bytes=0-0","User-Agent":"Mozilla/5.0 (compatible; RenqdCatalog/1.0; +https://renqd.app)"},redirect:"follow",signal:AbortSignal.timeout(7000)});
    const getType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (!response.ok || !getType.startsWith("image/")) {
      await response.body?.cancel();
      throw new Error(label + ": URL non raggiungibile o contenuto non immagine.");
    }
    const finalUrl = response.url || normalized;
    await response.body?.cancel();
    if (new URL(finalUrl).protocol !== "https:") throw new Error(label + ": redirect non sicuro.");
    return normalizeCatalogImageUrl(finalUrl) ?? normalized;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith(label + ":")) throw error;
    throw new Error(label + ": impossibile verificare il collegamento immagine.");
  }
}

function sourceRow(sheet: {rows:unknown[][]}, addedIndex: number): number {
  return sheet.rows.length + addedIndex + 1;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Autenticazione richiesta." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  if (profile?.status !== "APPROVED" || !["OWNER","ADMIN"].includes(String(profile.role))) {
    return NextResponse.json({ error: "Operazione riservata a OWNER e ADMIN approvati." }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as ManualBody | null;
  if (!body || !["NEW_FRANCHISE","NEW_SEASON"].includes(String(body.kind))) {
    return NextResponse.json({ error: "Tipo di inserimento non valido." }, { status: 400 });
  }
  const newFranchise = body.kind === "NEW_FRANCHISE";
  const seasonNumber = Number(body.seasonNumber);
  if (!Number.isInteger(seasonNumber) || seasonNumber < 1 || seasonNumber > 100) {
    return NextResponse.json({ error: "Il numero della stagione deve essere compreso tra 1 e 100." }, { status: 400 });
  }
  const inputQueens = Array.isArray(body.queens) ? body.queens : [];
  if (inputQueens.length < 1 || inputQueens.length > 60) {
    return NextResponse.json({ error: "Inserisci da 1 a 60 Queen per la stagione." }, { status: 400 });
  }

  let franchiseName = "";
  let franchiseId: string | null = null;
  let franchiseImage: string | null = null;
  let countryCode = "";
  if (newFranchise) {
    franchiseName = String(body.franchiseName ?? "").trim();
    if (!franchiseName || franchiseName.length > 100) return NextResponse.json({ error: "Il nome del franchise è obbligatorio (massimo 100 caratteri)." }, { status: 400 });
    try { franchiseImage = await verifyImageUrl(body.franchiseImageUrl, "Title Card"); }
    catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Immagine franchise non valida." }, { status: 400 }); }
    countryCode = String(body.countryCode ?? "").trim().toUpperCase() || inferCountry(franchiseName);
    if (countryCode && !COUNTRIES[countryCode]) return NextResponse.json({ error: "Selezione del paese non valida." }, { status: 400 });
    const normalized = normalizeCatalogName(franchiseName);
    const { data: existingFranchise } = await supabase.from("drag_race_catalog_franchises").select("id").eq("normalized_name", normalized).maybeSingle();
    if (existingFranchise) return NextResponse.json({ error: "Questo franchise è già presente nel catalogo." }, { status: 409 });
  } else {
    if (!body.franchiseId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.franchiseId)) {
      return NextResponse.json({ error: "Seleziona un franchise esistente." }, { status: 400 });
    }
    const { data: franchise, error } = await supabase.from("drag_race_catalog_franchises")
      .select("id,name,country_code").eq("id", body.franchiseId).maybeSingle();
    if (error || !franchise) return NextResponse.json({ error: "Il franchise selezionato non esiste più." }, { status: 404 });
    franchiseId = franchise.id;
    franchiseName = franchise.name;
    countryCode = franchise.country_code ?? "";
  }

  const { data: existingSeason } = franchiseId
    ? await supabase.from("drag_race_catalog_seasons").select("id").eq("franchise_id", franchiseId).eq("season_number", seasonNumber).maybeSingle()
    : { data: null };
  if (existingSeason) return NextResponse.json({ error: "Questa stagione esiste già per il franchise selezionato." }, { status: 409 });

  let poster: string;
  try { poster = await verifyImageUrl(body.posterUrl, "Poster stagione"); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Poster non valido." }, { status: 400 }); }

  const queens: Array<{name:string;imageUrl:string;normalized:string}> = [];
  const seen = new Set<string>();
  try {
    for (const [index, raw] of inputQueens.entries()) {
      const name = String(raw?.name ?? "").trim();
      if (!name || name.length > 120) throw new Error("Nome Queen " + (index + 1) + ": inserisci un nome (massimo 120 caratteri).");
      const normalized = normalizeCatalogName(name);
      if (seen.has(normalized)) throw new Error("La Queen " + name + " è ripetuta nel cast.");
      seen.add(normalized);
      queens.push({name,imageUrl:"",normalized});
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Dati cast non validi." }, { status: 400 });
  }
  try {
    const verifiedImages:string[]=[];
    for(let offset=0;offset<inputQueens.length;offset+=10){
      const batch=await Promise.all(inputQueens.slice(offset,offset+10).map((queen,index)=>verifyImageUrl(queen.imageUrl,"Immagine di "+queens[offset+index].name)));
      verifiedImages.push(...batch);
    }
    queens.forEach((queen,index)=>{queen.imageUrl=verifiedImages[index];});
  } catch (error) {
    return NextResponse.json({error:error instanceof Error?error.message:"Verifica immagini non riuscita."},{status:400});
  }

  const { data: latestWorkbook } = await supabase.from("drag_race_catalog_workbooks")
    .select("id,file_name,storage_path,sync_run_id,created_at").order("created_at",{ascending:false}).limit(1).maybeSingle();
  if (!latestWorkbook) return NextResponse.json({ error: "Non è presente un workbook ufficiale archiviato. Carica prima il file Excel di partenza." }, { status: 409 });
  const { data: latestRun } = await supabase.from("drag_race_catalog_sync_runs").select("status")
    .eq("id",latestWorkbook.sync_run_id).maybeSingle();
  if (latestRun?.status !== "SUCCEEDED") {
    return NextResponse.json({ error: "Completa prima la revisione e l'applicazione dell'ultima importazione del catalogo." }, { status: 409 });
  }

  const { data: workbookBlob, error: downloadError } = await supabase.storage.from("drag-race-archives").download(latestWorkbook.storage_path);
  if (downloadError || !workbookBlob) return NextResponse.json({ error: "Non è stato possibile recuperare il workbook ufficiale: " + (downloadError?.message ?? "file non disponibile") }, { status: 502 });
  const workbookBytes = Buffer.from(await workbookBlob.arrayBuffer());
  let sheets;
  try { sheets = readDragRaceWorkbook(workbookBytes); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Workbook ufficiale non leggibile." }, { status: 422 }); }
  const byName = new Map(sheets.map(sheet=>[sheet.name,sheet]));
  const franchiseSheet = byName.get("Franchise");
  const posterSheet = byName.get("Poster");
  const catalogSheet = byName.get("Catalogo");
  if (!franchiseSheet || !posterSheet || !catalogSheet) return NextResponse.json({ error: "Il workbook ufficiale non contiene i fogli Franchise, Poster e Catalogo." }, { status: 422 });

  const normalizedFranchise = normalizeCatalogName(franchiseName);
  if (newFranchise && franchiseSheet.rows.slice(1).some(row=>normalizeCatalogName(row[0])===normalizedFranchise)) {
    return NextResponse.json({ error: "Il franchise è già presente nel foglio Excel ufficiale." }, { status: 409 });
  }
  if (posterSheet.rows.slice(1).some(row=>normalizeCatalogName(row[0])===normalizedFranchise&&Number(row[1])===seasonNumber)) {
    return NextResponse.json({ error: "La stagione è già presente nel workbook ufficiale." }, { status: 409 });
  }

  const existingQueenKeys = queens.map(queen=>queen.normalized);
  const { data: existingQueens, error: queenLookupError } = await supabase.from("drag_race_catalog_queens")
    .select("id,name,normalized_name,image_url,identity_status")
    .in("normalized_name",existingQueenKeys).neq("identity_status","MERGED");
  if (queenLookupError) return NextResponse.json({ error: "Impossibile verificare le identità Queen esistenti: "+queenLookupError.message }, { status: 502 });
  const existingByName = new Map<string,Array<{id:string;name:string;image_url:string|null;identity_status:string}>>();
  for (const queen of existingQueens ?? []) {
    const list = existingByName.get(queen.normalized_name) ?? [];
    list.push({id:queen.id,name:queen.name,image_url:queen.image_url,identity_status:queen.identity_status});
    existingByName.set(queen.normalized_name,list);
  }

  const ambiguousIdentityNames=[...existingByName.entries()].filter(([,matches])=>matches.length>1).map(([name])=>name);
  if(ambiguousIdentityNames.length){
    return NextResponse.json({error:"Una o più Queen corrispondono a più identità già presenti ("+ambiguousIdentityNames.join(", ")+"). Risolvi prima l'ambiguità nel catalogo; non verrà creato alcun nuovo record."},{status:409});
  }

  let updatedWorkbook: Buffer;
  try {
    updatedWorkbook = appendDragRaceWorkbookRows(workbookBytes,{
      franchise:newFranchise?{name:franchiseName,imageUrl:franchiseImage!,countryCode:countryCode||"",countryName:normalizeCatalogName(franchiseName).includes("down under")?"Australia & New Zealand":countryCode?COUNTRIES[countryCode].name:"International",flagEmoji:normalizeCatalogName(franchiseName).includes("down under")?"🇦🇺🇳🇿":countryCode?COUNTRIES[countryCode].flag:"🌍"}:null,
      season:{franchise:franchiseName,number:seasonNumber,posterUrl:poster},
      queens:queens.map(({name,imageUrl})=>({name,imageUrl})),
    });
    const verification = new Map(readDragRaceWorkbook(updatedWorkbook).map(sheet=>[sheet.name,sheet]));
    if ((verification.get("Catalogo")?.rows.length??0)!==catalogSheet.rows.length+queens.length
      || (verification.get("Poster")?.rows.length??0)!==posterSheet.rows.length+1
      || (verification.get("Franchise")?.rows.length??0)!==franchiseSheet.rows.length+(newFranchise?1:0)) {
      throw new Error("La verifica del workbook aggiornato non ha restituito i conteggi attesi.");
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Aggiornamento workbook non riuscito." }, { status: 422 });
  }

  const checksum = createHash("sha256").update(updatedWorkbook).digest("hex");
  const sourceVersion = "catalog-manual-incremental-" + checksum.slice(0,12);
  const { data: duplicateRun } = await supabase.from("drag_race_catalog_sync_runs").select("id,status")
    .eq("idempotency_key",checksum).maybeSingle();
  if (duplicateRun) return NextResponse.json({ ok:true,alreadyStaged:true,runId:duplicateRun.id,status:duplicateRun.status });

  const storagePath = "catalog/" + checksum + ".xlsx";
  const { error: uploadError } = await supabase.storage.from("drag-race-archives").upload(storagePath,updatedWorkbook,{
    contentType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",upsert:true,cacheControl:"3600",
  });
  if (uploadError) return NextResponse.json({ error:"Workbook aggiornato ma non archiviato: "+uploadError.message },{status:502});

  const newQueenCount = queens.filter(queen=>!(existingByName.get(queen.normalized)?.length)).length;
  const reviews = queens.filter(queen=>(existingByName.get(queen.normalized)?.length??0)>0);
  const { data: run, error: runError } = await supabase.from("drag_race_catalog_sync_runs").insert({
    idempotency_key:checksum,file_name:latestWorkbook.file_name,file_checksum:checksum,source_version:sourceVersion,
    status:"VALIDATING",franchise_count:newFranchise?1:0,season_count:1,queen_count:newQueenCount,
    participation_count:queens.length,duplicate_count:reviews.length,error_count:0,actor_id:user.id,
  }).select("id").single();
  if (runError || !run) return NextResponse.json({ error:"Impossibile creare la nuova importazione: "+(runError?.message??"errore sconosciuto") },{status:500});

  try {
    const stagedRows: Array<Record<string,unknown>> = [];
    if (newFranchise) stagedRows.push({
      sync_run_id:run.id,sheet_name:"Franchise",row_number:sourceRow(franchiseSheet,0),
      raw_data:{Franchise:franchiseName,Immagine:franchiseImage,"Codice Paese":countryCode||null,
        Paese:normalizeCatalogName(franchiseName).includes("down under")?"Australia & New Zealand":countryCode?COUNTRIES[countryCode].name:"International",
        Bandiera:normalizeCatalogName(franchiseName).includes("down under")?"🇦🇺🇳🇿":countryCode?COUNTRIES[countryCode].flag:"🌍",
        _originalImageUrl:franchiseImage,_countryCode:countryCode||null,
        _countryName:normalizeCatalogName(franchiseName).includes("down under")?"Australia & New Zealand":countryCode?COUNTRIES[countryCode].name:"International",
        _flagEmoji:normalizeCatalogName(franchiseName).includes("down under")?"🇦🇺🇳🇿":countryCode?COUNTRIES[countryCode].flag:"🌍"},
      normalized_key:normalizedFranchise,status:"VALID",validation_errors:[],
    });
    stagedRows.push({
      sync_run_id:run.id,sheet_name:"Poster",row_number:sourceRow(posterSheet,0),
      raw_data:{Franchise:franchiseName,Stagione:seasonNumber,Immagine:poster,_originalImageUrl:poster},
      normalized_key:normalizedFranchise+"|"+seasonNumber,status:"VALID",validation_errors:[],
    });
    queens.forEach((queen,index)=>{
      stagedRows.push({
        sync_run_id:run.id,sheet_name:"Catalogo",row_number:sourceRow(catalogSheet,index),
        raw_data:{Franchise:franchiseName,Stagione:seasonNumber,"Nome queen":queen.name,"Placement finale":null,Immagine:queen.imageUrl,
          _originalImageUrl:queen.imageUrl,_sourceRow:sourceRow(catalogSheet,index)},
        normalized_key:normalizedFranchise+"|"+seasonNumber+"|"+queen.normalized,status:"VALID",validation_errors:[],
      });
    });
    const { error: rowsError } = await supabase.from("drag_race_catalog_import_rows").insert(stagedRows);
    if (rowsError) throw new Error(rowsError.message);

    const reviewRows = reviews.map(queen=>({
      sync_run_id:run.id,entity_type:"QUEEN",candidate_key:queen.normalized,status:"OPEN",
      records:{kind:"repeated_name_identity_review",appearances:[{source_row:sourceRow(catalogSheet,queens.indexOf(queen)),
        franchise:franchiseName,season:seasonNumber,name:queen.name,image_url:queen.imageUrl}],
        existingQueens:existingByName.get(queen.normalized)??[]},
    }));
    if (reviewRows.length) {
      const { error: reviewError } = await supabase.from("drag_race_catalog_duplicate_reviews").insert(reviewRows);
      if (reviewError) throw new Error(reviewError.message);
    }
    const { error: workbookError } = await supabase.from("drag_race_catalog_workbooks").insert({
      version:sourceVersion,file_name:latestWorkbook.file_name,storage_path:storagePath,file_checksum:checksum,
      sync_run_id:run.id,uploaded_by:user.id,
    });
    if (workbookError) throw new Error(workbookError.message);
    const { error: updateError } = await supabase.from("drag_race_catalog_sync_runs").update({
      status:"NEEDS_REVIEW",completed_at:new Date().toISOString(),
      error_details:[{code:"INCREMENTAL_MANUAL_ADD",newFranchise,franchise:franchiseName,season:seasonNumber,
        queens:queens.length,identityReviews:reviews.length}],
    }).eq("id",run.id);
    if (updateError) throw new Error(updateError.message);
    return NextResponse.json({ok:true,runId:run.id,status:"NEEDS_REVIEW",
      counts:{franchises:newFranchise?1:0,seasons:1,queens:newQueenCount,participations:queens.length,identityReviews:reviews.length}});
  } catch (error) {
    const message = error instanceof Error ? error.message : "Errore durante la preparazione del catalogo.";
    await supabase.from("drag_race_catalog_sync_runs").update({status:"PARTIAL",error_details:[{code:"MANUAL_ADD_FAILED",message}]}).eq("id",run.id);
    return NextResponse.json({error:"Inserimento parziale: "+message,runId:run.id},{status:502});
  }
}
