import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readDragRaceWorkbook } from "@/lib/drag-race/xlsx-reader";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type ParsedQueen = { name: string; rank: string | null; results: Array<{ episode: number; placement: string | null }> };
type ParsedEpisode = { number: number; title: string; subtitle?: string | null };
type ParsedSheet = { id: string; sheetName: string; suggestedFranchiseCode: string | null; seasonNumber: number | null; episodes: ParsedEpisode[]; queens: ParsedQueen[]; warnings: string[] };

const PREFIXES: Array<[string,string]> = [
  ["CAN AS","CAS"],["FR AS","FRAS"],["PH SR","PHSR"],["MX LR","MXLR"],
  ["UKVsTW","UKVTW"],["CanVsTW","CVTW"],["DUVTW","DUVTW"],
  ["ESAS","ESAS"],["GAS","GAS"],["AS","AS"],["TH","TH"],["UK","UK"],
  ["CAN","CA"],["HOL","NL"],["DU","DU"],["ES","ES"],["IT","IT"],
  ["FR","FR"],["PH","PH"],["BE","BE"],["SV","SE"],["MEX","MX"],
  ["BRZ","BR"],["GER","DE"],["S","US"]
];

function cell(value: unknown): string { return value == null ? "" : String(value).replace(/\s+/g," ").trim(); }
function normalized(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
}
function sheetFranchise(name: string): { code: string | null; season: number | null } {
  const clean = name.trim();
  const number = clean.match(/(\d+)\s*$/);
  if (!number) return { code: null, season: null };
  const prefix = clean.slice(0, number.index).trim();
  const found = PREFIXES.find(([alias]) => alias.toLowerCase() === prefix.toLowerCase());
  return { code: found ? found[1] : null, season: Number(number[1]) };
}
function parseSeason(sheetName: string, rows: unknown[][]): ParsedSheet | null {
  const contestantHeaders = new Set(["contestant","contestants","queen","queens","cast","name","contestant name","queen name"]);
  const normalizedCell = (value: unknown) => normalized(cell(value));
  const episodeNumber = (value: unknown) => {
    const raw = cell(value);
    const match = raw.match(/^(?:ep|episode)\\s*#?\\s*(\\d+)$/i) || raw.match(/^(\\d+)$/);
    return match ? Number(match[1] || match[2]) : null;
  };
  const headerCandidates = rows.slice(0, 12).map((row,index) => {
    const contestantIndex = row.findIndex(value => contestantHeaders.has(normalizedCell(value)));
    const episodeColumns = row.flatMap((value,index) => {
      const number=episodeNumber(value);
      return number&&number>0&&number<=50?[{index,number}]:[];
    });
    return {index,contestantIndex,episodeColumns};
  }).filter(candidate=>candidate.contestantIndex>=0&&candidate.episodeColumns.length>0);
  if(!headerCandidates.length)return null;
  const headerCandidate=headerCandidates.sort((a,b)=>b.episodeColumns.length-a.episodeColumns.length||a.index-b.index)[0];
  const {index:headerIndex,contestantIndex,episodeColumns}=headerCandidate;
  const header=rows[headerIndex]??[];
  const rankIndex=header.findIndex(value=>["rank","final placement","final rank","placement"].includes(normalizedCell(value)));
  const metadataRows: unknown[][]=[];
  let firstDataIndex=-1;
  for(let index=headerIndex+1;index<rows.length;index++){
    const row=rows[index]??[];
    const first=cell(row[contestantIndex]);
    const key=normalized(first);
    if(!first||contestantHeaders.has(key)||["challenge","episode","episode title","episode name","challenge name","mini challenge","maxi challenge","lip sync","lipsync","episode names","challenge titles"].includes(key)||key.startsWith("episode ")||key.startsWith("ep ")||key.startsWith("challenge ")){
      if(episodeColumns.some(column=>cell(row[column.index])))metadataRows.push(row);
      continue;
    }
    if(first.length>120||/^(?:total|average|average score|ppe|notes?|source)$/i.test(first))break;
    firstDataIndex=index;
    break;
  }
  if(firstDataIndex<0)return null;
  const episodes=episodeColumns.map(({index,number})=>{
    const values=metadataRows.map(row=>cell(row[index])).filter(Boolean);
    return {number,title:values[0]??"Episodio "+number,subtitle:values.slice(1).join(" · ")||null};
  });
  const queens:ParsedQueen[]=[];
  for(const row of rows.slice(firstDataIndex)){
    const name=cell(row[contestantIndex]);
    if(!name)continue;
    const key=normalized(name);
    if(contestantHeaders.has(key)||["total","average","average score","ppe","notes","source"].includes(key))break;
    if(name.length>120)continue;
    const results=episodeColumns.map(({index,number})=>{
      const raw=cell(row[index]);
      return {episode:number,placement:raw&&normalized(raw)!=="nan"?raw:null};
    });
    const rank=rankIndex>=0?cell(row[rankIndex])||null:null;
    if(results.some(result=>result.placement)||rank)queens.push({name,rank,results});
  }
  if(!queens.length)return null;
  const franchise=sheetFranchise(sheetName);
  const warnings:string[]=[];
  if(!franchise.code)warnings.push("Franchise non riconosciuto automaticamente: selezionalo manualmente.");
  if(!franchise.season)warnings.push("Numero stagione non riconosciuto: inseriscilo manualmente.");
  if(queens.length<2)warnings.push("Il foglio contiene meno di due Queen.");
  if(metadataRows.length>2)warnings.push("Sono state trovate più righe descrittive: controlla i sottotitoli degli episodi in anteprima.");
  return {id:sheetName,sheetName,suggestedFranchiseCode:franchise.code,seasonNumber:franchise.season,episodes,queens,warnings};
}
async function loadBytes(request: Request): Promise<{bytes: Buffer; fileName: string}> {
  const form = await request.formData();
  const file = form.get("file");
  if (file instanceof File) {
    if (!file.name.toLowerCase().endsWith(".xlsx") || file.size < 100 || file.size > 250 * 1024 * 1024) throw new Error("Il file deve essere un .xlsx valido, massimo 250 MB.");
    return {bytes:Buffer.from(await file.arrayBuffer()),fileName:file.name};
  }
  const sheetUrl = String(form.get("sheetUrl") ?? "").trim();
  if (!sheetUrl) throw new Error("Carica un file Excel oppure inserisci un link Google Sheets.");
  let parsed: URL;
  try { parsed = new URL(sheetUrl); } catch { throw new Error("Il link Google Sheets non è valido."); }
  if (parsed.protocol !== "https:" || parsed.hostname !== "docs.google.com") throw new Error("Sono accettati soltanto link HTTPS di Google Sheets.");
  const match = parsed.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (!match) throw new Error("Il link non identifica un foglio Google Sheets.");
  const exportUrl = "https://docs.google.com/spreadsheets/d/"+match[1]+"/export?format=xlsx";
  let response = await fetch(exportUrl,{redirect:"manual",signal:AbortSignal.timeout(15000),headers:{"User-Agent":"Renqd Track Record Import/1.0"}});
  if ([301,302,303,307,308].includes(response.status)) {
    const location=response.headers.get("location");
    if(!location)throw new Error("Google Sheets ha restituito un reindirizzamento non valido.");
    const redirected=new URL(location,exportUrl);
    if(redirected.protocol!=="https:"||(redirected.hostname!=="docs.google.com"&&!redirected.hostname.endsWith(".googleusercontent.com")))throw new Error("Il reindirizzamento Google Sheets non è sicuro.");
    response=await fetch(redirected,{redirect:"error",signal:AbortSignal.timeout(15000),headers:{"User-Agent":"Renqd Track Record Import/1.0"}});
  }
  if (!response.ok) throw new Error(response.status===401||response.status===403?"Google Sheets non è accessibile: condividilo in sola lettura tramite link.":"Impossibile scaricare il Google Sheet.");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 100 || bytes.length > 250 * 1024 * 1024) throw new Error("Il Google Sheet esportato supera il limite di 250 MB o non è un XLSX valido.");
  return {bytes,fileName:"Google Sheets.xlsx"};
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {data:{user}} = await supabase.auth.getUser();
  if (!user) return NextResponse.json({error:"Autenticazione richiesta."},{status:401});
  try {
    let workbook: Array<{name:string;rows:unknown[][]}>;let fileName="Workbook Excel";
    if(request.headers.get("content-type")?.includes("application/json")){
      const body=await request.json().catch(()=>null) as {fileName?:unknown;sheets?:unknown} | null;
      if(!body||!Array.isArray(body.sheets)||body.sheets.length>200)throw new Error("Dati workbook non validi.");
      let cellCount=0;
      workbook=body.sheets.map((raw,index)=>{
        if(!raw||typeof raw!=="object")throw new Error("Foglio Excel non valido.");
        const sheet=raw as {name?:unknown;rows?:unknown};
        if(typeof sheet.name!=="string"||sheet.name.length>100||!Array.isArray(sheet.rows)||sheet.rows.length>1000)throw new Error("Struttura foglio Excel non valida.");
        const rows=sheet.rows.map(row=>{
          if(!Array.isArray(row)||row.length>100)throw new Error("Riga Excel non valida.");
          cellCount+=row.length;if(cellCount>100000)throw new Error("Il workbook contiene troppe celle.");
          return row.map(value=>value===null||typeof value==="string"||typeof value==="number"||typeof value==="boolean"?value:null);
        });
        return {name:sheet.name,rows};
      });
      fileName=typeof body.fileName==="string"?body.fileName.slice(0,160):fileName;
    }else{
      const loaded=await loadBytes(request);fileName=loaded.fileName;workbook=readDragRaceWorkbook(loaded.bytes);
    }
    const parsed = workbook.flatMap(sheet => {
      if (["HOF","2026 circle","Punteggi","P"].includes(sheet.name)) return [];
      const result = parseSeason(sheet.name,sheet.rows);
      return result ? [result] : [];
    });
    if (!parsed.length) return NextResponse.json({error:"Non ho trovato fogli stagione con intestazione Contestant e colonne episodio riconoscibili."},{status:422});
    if (parsed.length > 150) return NextResponse.json({error:"Il workbook contiene troppe stagioni importabili."},{status:400});
    const {data:franchises,error:franchiseError} = await supabase.from("drag_race_franchises").select("code,name").order("name");
    if (franchiseError) throw new Error("Impossibile caricare i franchise Renqd.");
    const franchiseCodes=new Set((franchises??[]).map(item=>String(item.code).toUpperCase()));
    const validatedSheets=parsed.map(sheet=>({...sheet,suggestedFranchiseCode:sheet.suggestedFranchiseCode&&franchiseCodes.has(sheet.suggestedFranchiseCode.toUpperCase())?sheet.suggestedFranchiseCode:null,warnings:sheet.suggestedFranchiseCode&&!franchiseCodes.has(sheet.suggestedFranchiseCode.toUpperCase())?[...sheet.warnings,"Codice franchise non presente nel catalogo Renqd: associa manualmente il franchise corretto."]:sheet.warnings}));
    const {data:rules,error:rulesError} = await supabase.from("drag_race_track_record_scoring_rules").select("placement_key,label,score,color,sort_order").order("sort_order");
    if (rulesError) throw new Error("Impossibile caricare le regole dei placement.");
    return NextResponse.json({ok:true,fileName,sheets:validatedSheets,franchises:franchises??[],rules:rules??[]});
  } catch (error) {
    return NextResponse.json({error:error instanceof Error?error.message:"Analisi del workbook non riuscita."},{status:400});
  }
}
