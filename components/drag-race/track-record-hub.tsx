"use client";
import {useMemo,useState,type FormEvent} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import {FranchisePicker} from "@/components/drag-race/franchise-picker";
import {ArrowLeft,ChevronDown,FilePlus,LoaderCircle,Search,Trophy,Upload,FileSpreadsheet,Check} from "lucide-react";
import type {TrackRecordData,TrackRecordEpisode,TrackRecordQueen} from "@/lib/drag-race/track-record";
type Template={id:string;franchise_code:string;season_number:number;display_title:string;year:number|null;season_id:string|null;episodes:TrackRecordEpisode[];queens:TrackRecordQueen[];source_metadata?:{source_id?:string;source_version?:string;source_url?:string;generated_at?:string;placement_mode?:string;poster_url?:string}};
type RecordItem={id:string;title:string;season_id:string|null;visibility:string;updated_at:string;record_data:TrackRecordData};
type CatalogQueen={id:string;name:string;aliases:string[];image_url:string|null};
type HallOfFameEntry={id:string;queenId:string|null;queenName:string;imageUrl:string|null;franchiseCode:string;seasonNumber:number|null;year:number|null;seasonTitle:string;recordId:string};
type ImportSheet={id:string;sheetName:string;suggestedFranchiseCode:string|null;seasonNumber:number|null;franchiseCode:string;episodes:Array<{number:number;title:string}>;queens:Array<{name:string;rank:string|null;results:Array<{episode:number;placement:string|null}>}>;warnings:string[]};
type ImportRule={placement_key:string;label:string;score:number;color:string;sort_order:number};
type Props={userId:string;templates:Template[];records:RecordItem[];franchiseNames:Record<string,string>;hallOfFame:HallOfFameEntry[];catalogQueens:CatalogQueen[]};
export function TrackRecordHub({userId,templates,records,franchiseNames,hallOfFame,catalogQueens}:Props){
 const router=useRouter();const db=createClient();const [busy,setBusy]=useState<string|null>(null);const [notice,setNotice]=useState("");const [franchise,setFranchise]=useState("US");const [search,setSearch]=useState("");const [rankedOpen,setRankedOpen]=useState(false);const [draftOpen,setDraftOpen]=useState(false);
 const [importOpen,setImportOpen]=useState(false);const [importFile,setImportFile]=useState<File|null>(null);const [importSheetUrl,setImportSheetUrl]=useState("");const [importBusy,setImportBusy]=useState(false);const [importSheets,setImportSheets]=useState<ImportSheet[]>([]);const [importRules,setImportRules]=useState<ImportRule[]>([]);const [importMessage,setImportMessage]=useState("");const [importSelected,setImportSelected]=useState<string[]>([]);
 const customOptions=catalogQueens.filter(q=>{const s=queenSearch.trim().toLowerCase();return s&&(q.name.toLowerCase().includes(s)||(q.aliases??[]).some(a=>a.toLowerCase().includes(s)));}).slice(0,12);
 async function analyzeImport(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(importBusy)return;setImportBusy(true);setImportMessage("");setImportSheets([]);setImportSelected([]);
  try{const body=new FormData();if(importFile)body.append("file",importFile);else body.append("sheetUrl",importSheetUrl.trim());const response=await fetch("/api/drag-race/track-record/import/preview",{method:"POST",body});const result=await response.json();if(!response.ok)throw new Error(result.error??"Analisi non riuscita.");const sheets=(result.sheets??[]).map((sheet:ImportSheet)=>({...sheet,franchiseCode:sheet.suggestedFranchiseCode??""}));setImportSheets(sheets);setImportRules(result.rules??[]);setImportMessage("Analisi completata. I fogli HOF, Punteggi e di supporto non vengono importati come stagioni.");setImportSelected(sheets.filter((s:ImportSheet)=>s.franchiseCode&&s.seasonNumber&&!records.some(r=>r.record_data.franchise_code===s.franchiseCode&&Number(r.record_data.season_number)===s.seasonNumber)).map((s:ImportSheet)=>s.id));}
  catch(error){setImportMessage(error instanceof Error?error.message:"Importazione non riuscita.");}finally{setImportBusy(false);}
 }
 function updateImportSheet(id:string,patch:Partial<ImportSheet>){setImportSheets(old=>old.map(sheet=>sheet.id===id?{...sheet,...patch}:sheet));}
 async function confirmImport(){
  if(importBusy||!importSelected.length)return;setImportBusy(true);setImportMessage("");let imported=0,failed=0,skipped=0;
  const normalize=(value:string)=>value.normalize("NFKD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const importedKeys=new Set<string>();
  for(const sheet of importSheets.filter(item=>importSelected.includes(item.id))){
   const code=sheet.franchiseCode;const seasonNumber=Number(sheet.seasonNumber);
   if(!code||!Number.isInteger(seasonNumber)||seasonNumber<1){failed++;continue;}
   const duplicateKey=code+":"+seasonNumber;
   if(records.some(r=>r.record_data.franchise_code===code&&Number(r.record_data.season_number)===seasonNumber)||importedKeys.has(duplicateKey)){skipped++;continue;}
   importedKeys.add(duplicateKey);
   const template=templates.find(t=>t.franchise_code===code&&Number(t.season_number)===seasonNumber);
   const customPlacements:Array<{placement_key:string;label:string;score:number;color:string}>=[];
   const usedCustom=new Map<string,{placement_key:string;label:string;score:number;color:string}>();
   const roster=sheet.queens.map((queen,index)=>{
    const matches=catalogQueens.filter(item=>normalize(item.name)===normalize(queen.name)||(item.aliases??[]).some(alias=>normalize(alias)===normalize(queen.name)));
    const catalog=matches.length===1?matches[0]:null;
    const final=queen.rank??queen.results[queen.results.length-1]?.placement??null;
    const winner=normalize(final??"")==="1st"||normalize(final??"").includes("winner");
    const results=queen.results.map(result=>{
     if(!result.placement)return {episode:result.episode,placement:null};
     const key=normalize(result.placement);
     const rule=importRules.find(item=>normalize(item.label)===key||normalize(item.placement_key)===key);
     if(rule)return {episode:result.episode,placement:rule.placement_key};
     const existing=usedCustom.get(key);
     const custom=existing??{placement_key:"IMPORT:"+key.toUpperCase().replace(/[^A-Z0-9]+/g,"_"),label:result.placement,score:0,color:"#8b8580"};
     if(!existing){usedCustom.set(key,custom);customPlacements.push(custom);}
     return {episode:result.episode,placement:custom.placement_key};
    });
    return {id:catalog?.id??"import-"+crypto.randomUUID()+"-"+index,name:catalog?.name??queen.name,image_url:catalog?.image_url??null,winner,final_placement:final,results,ppe_episode_numbers:sheet.episodes.filter(ep=>!ep.title.toLowerCase().includes("final")).map(ep=>ep.number)};
   });
   const episodes=sheet.episodes.map(ep=>({number:ep.number,title:ep.title,counts_for_ppe:!ep.title.toLowerCase().includes("final")}));
   const recordData={franchise_code:code,season_number:seasonNumber,year:null,episodes,queens:roster,custom_placements:customPlacements,source_template_id:template?.id,source_metadata:{source_id:"user-import",source_version:"1",placement_mode:"MANUAL" as const}};
   const title=template?.display_title??((franchiseNames[code]??code)+" · Season "+seasonNumber);
   const {error}=await db.from("drag_race_track_records").insert({owner_id:userId,season_id:template?.season_id??null,title,visibility:"PRIVATE",record_data:recordData,is_official:false});
   if(error)failed++;else imported++;
  }
  setImportBusy(false);setImportSelected([]);
  setImportMessage("Importazione conclusa: "+imported+" importate, "+skipped+" saltate perché già presenti, "+failed+" non riuscite. I placement non riconosciuti sono stati conservati come placement custom con punteggio 0 da verificare.");
  if(imported>0)router.refresh();
 }

