"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {toPng} from "html-to-image";
import Link from "next/link";
import Image from "next/image";
import {createClient} from "@/lib/supabase/client";
import {ArrowLeft,Check,Download,FileSpreadsheet,FileText,LoaderCircle,Save,Share2,Plus,Trash2,X,Save as SaveIcon,ZoomIn,ZoomOut,Undo2,Redo2,GripVertical} from "lucide-react";
import {Dialog} from "@/components/ui/dialog";
import {sortTrackRecordQueens,getQuintPlacementPresentation,QUINT_PLACEMENTS,QUINT_BORDERS,QUINT_SUBTEXTS,type TrackRecordData,type TrackRecordPlacementScore,type TrackRecordQueen} from "@/lib/drag-race/track-record";
import {TrackRecordSocial} from "@/components/drag-race/track-record-social";

type CatalogQueen={id:string;name:string;aliases:string[];image_url:string|null};
type Props={recordId:string;title:string;visibility:"PUBLIC"|"PRIVATE";initialData:TrackRecordData;rules:TrackRecordPlacementScore[];canEdit:boolean;catalogQueens:CatalogQueen[];userId:string;ownerId:string;canModerateComments:boolean;socialEnabled:boolean};
type PendingRemoval={type:"queen";key:string}|{type:"episode";key:number};

export function TrackRecordEditor({recordId,title,visibility:initialVisibility,initialData,rules,canEdit,catalogQueens,userId,ownerId,canModerateComments,socialEnabled}:Props){
 const db=createClient();const router=useRouter();const exportRef=useRef<HTMLDivElement|null>(null);
 const [data,setData]=useState(initialData);
 const historyRef=useRef<{past:TrackRecordData[];future:TrackRecordData[]}>({past:[],future:[]});
 const [historyVersion,setHistoryVersion]=useState(0);
 const [historyAvailability,setHistoryAvailability]=useState({canUndo:false,canRedo:false});
 const [settingsOpen,setSettingsOpen]=useState(false);
 const [dragQueenKey,setDragQueenKey]=useState<string|null>(null);
 const [dragEpisodeNumber,setDragEpisodeNumber]=useState<number|null>(null);
 const [customBorderLabel,setCustomBorderLabel]=useState("");
 const [customBorderColor,setCustomBorderColor]=useState("#d4a900");
 const [customSubtextLabel,setCustomSubtextLabel]=useState("");
 const [customSubtextValue,setCustomSubtextValue]=useState("");
 const dataRef=useRef(initialData);
 const saveQueue=useRef<Promise<void>>(Promise.resolve());
 const pendingSaves=useRef(0);
 const [saving,setSaving]=useState(false);
 const [savedAt,setSavedAt]=useState<string|null>(null);
 const [error,setError]=useState("");
 const [visibility,setVisibility]=useState(initialVisibility);
 const [visibilitySaving,setVisibilitySaving]=useState(false);
 const [recordTitle,setRecordTitle]=useState(title);const savedTitle=useRef(title);
 const [titleSaving,setTitleSaving]=useState(false);
 const [pendingRemoval,setPendingRemoval]=useState<PendingRemoval|null>(null);
 const [queenSearch,setQueenSearch]=useState("");
 const [customQueenName,setCustomQueenName]=useState("");
 const [customQueenImage,setCustomQueenImage]=useState("");
 const [customPlacementLabel,setCustomPlacementLabel]=useState("");
 const [customPlacementScore,setCustomPlacementScore]=useState("1");
 const [customPlacementColor,setCustomPlacementColor]=useState("#8b8580");
 const [deleteOpen,setDeleteOpen]=useState(false);const [deleteBusy,setDeleteBusy]=useState(false);const [shareNotice,setShareNotice]=useState("");const [exportBusy,setExportBusy]=useState(false);
 const [visibilityMenu,setVisibilityMenu]=useState(false);const [zoom,setZoom]=useState(100);const [openPlacement,setOpenPlacement]=useState<string|null>(null);const [queenExpanded,setQueenExpanded]=useState<string|null>(null);

 const isCustomSeason=data.source_metadata?.source_id==="user-custom"||(data.source_metadata?.source_id==="user-import"&&!data.source_template_id);
 const canManageRoster=canEdit&&isCustomSeason;
 const availableRules=useMemo(()=>{const custom=(data.custom_placements??[]).map((x,index)=>({...x,sort_order:2000+index}));const base=[...rules,...QUINT_PLACEMENTS.filter(x=>!rules.some(rule=>rule.placement_key===x.placement_key)),...custom];const combos=Array.from(new Set(data.queens.flatMap(q=>q.results.map(result=>result.placement??"").filter(value=>/^(RTRN|QUIT|DISQ|DEPT)_/.test(value))))).map((key,index)=>{const prefix=key.slice(0,key.indexOf("_"));const baseKey=key.slice(key.indexOf("_")+1);const rule=base.find(item=>item.placement_key===baseKey);return {placement_key:key,label:prefix+" "+(rule?.label??baseKey),score:rule?.score??0,color:rule?.color??"#888888",sort_order:3000+index};});return [...base,...combos].sort((a,b)=>a.sort_order-b.sort_order);},[rules,data.custom_placements,data.queens]);
 const availableBorders=useMemo(()=>[...QUINT_BORDERS,...(data.custom_borders??[])],[data.custom_borders]);
 const availableSubtexts=useMemo(()=>[...QUINT_SUBTEXTS,...(data.custom_subtexts??[])],[data.custom_subtexts]);
 const sorted=useMemo(()=>sortTrackRecordQueens(data,rules),[data,rules]);
 const filteredQueenOptions=useMemo(()=>{
  const term=queenSearch.trim().toLowerCase();
  if(!term)return [];
  return catalogQueens.filter(q=>q.name.toLowerCase().includes(term)||(q.aliases??[]).some(alias=>alias.toLowerCase().includes(term))).slice(0,12);
 },[catalogQueens,queenSearch]);
 const ppe=(value:number|null)=>value===null?"—":value.toFixed(2);


 async function persistData(next:TrackRecordData,recordHistory=true){
  if(recordHistory){const snapshot=JSON.parse(JSON.stringify(dataRef.current)) as TrackRecordData;historyRef.current={past:[...historyRef.current.past.slice(-49),snapshot],future:[]};setHistoryAvailability({canUndo:true,canRedo:false});setHistoryVersion(v=>v+1);}
  dataRef.current=next;setData(next);setError("");pendingSaves.current+=1;setSaving(true);
  const queued=saveQueue.current.catch(()=>undefined).then(async()=>{
   const {error:saveError}=await db.from("drag_race_track_records").update({record_data:next,updated_at:new Date().toISOString()}).eq("id",recordId);
   if(saveError)throw new Error(saveError.message);
  });
  saveQueue.current=queued;
  try{await queued;setSavedAt(new Date().toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit",second:"2-digit"}));}
  catch(saveError){setError("Salvataggio non riuscito: "+(saveError instanceof Error?saveError.message:"errore sconosciuto"));}
  finally{pendingSaves.current=Math.max(0,pendingSaves.current-1);if(pendingSaves.current===0)setSaving(false);}
 }
 async function updateVisibility(nextVisibility:"PUBLIC"|"PRIVATE"){
  if(!canEdit||nextVisibility===visibility)return;
  const previous=visibility;setVisibility(nextVisibility);setVisibilitySaving(true);setError("");
  const {error:updateError}=await db.from("drag_race_track_records").update({visibility:nextVisibility,updated_at:new Date().toISOString()}).eq("id",recordId);
  if(updateError){setVisibility(previous);setError("Visibilità non aggiornata: "+updateError.message);}
  setVisibilitySaving(false);
 }
 async function updateTitle(){
  const nextTitle=recordTitle.trim();
  if(!canEdit||!nextTitle||nextTitle===savedTitle.current)return;
  if(nextTitle.length>120){setError("Il titolo può contenere al massimo 120 caratteri.");setRecordTitle(title);return;}
  setTitleSaving(true);setError("");
  const {error:updateError}=await db.from("drag_race_track_records").update({title:nextTitle,updated_at:new Date().toISOString()}).eq("id",recordId);
  if(updateError){setError("Titolo non aggiornato: "+updateError.message);setRecordTitle(title);}
  setTitleSaving(false);
 }
 async function updatePlacement(queenKey:string,episode:number,placement:string){
  if(!canEdit)return;
  const base=dataRef.current;
  const currentQueen=base.queens.find(q=>(q.id??q.name)===queenKey);
  const previous=currentQueen?.results.find(result=>result.episode===episode)?.placement??"";
  let nextPlacement=placement;
  if(previous==="RTRN"&&placement&&placement!=="RTRN")nextPlacement="RTRN_"+placement;
  else if(previous==="QUIT"&&placement&&placement!=="QUIT")nextPlacement="QUIT_"+placement;
  else if(previous==="DISQ"&&placement&&placement!=="DISQ")nextPlacement="DISQ_"+placement;
  else if(previous==="DEPT"&&placement&&placement!=="DEPT")nextPlacement="DEPT_"+placement;
  const selectedRule=availableRules.find(rule=>rule.placement_key===nextPlacement);
  const terminal=new Set(["ELIM","FELIM","DELIM","ELIM_R1","EXTM","QUIT","DISQ","DEPT","CUT","HIGH_CUT","OUT_EVENT"]);
  const normalized=nextPlacement.toUpperCase();
  const isTerminal=terminal.has(normalized)||normalized.startsWith("QUIT_")||normalized.startsWith("DISQ_")||normalized.startsWith("DEPT_")||(normalized.startsWith("RTRN_")&&terminal.has(normalized.slice(5)));
  const next:TrackRecordData={...base,queens:base.queens.map(q=>{
   if((q.id??q.name)!==queenKey)return q;
   let results=q.results.some(x=>x.episode===episode)?q.results.map(x=>x.episode===episode?{...x,placement:nextPlacement||null}:x):[...q.results,{episode,placement:nextPlacement||null}];
   if(base.settings?.auto_fill_out!==false&&isTerminal)results=results.map(result=>result.episode>episode&&!result.placement?{...result,placement:"OUT"}:result);
   const ppeEpisodes=q.ppe_episode_numbers;
   const nextPpe=ppeEpisodes===undefined?undefined:nextPlacement&&selectedRule&&!selectedRule.placement_key.startsWith("IMPORT:")?[...new Set([...ppeEpisodes,episode])]:ppeEpisodes.filter(number=>number!==episode);
   return {...q,results,ppe_episode_numbers:nextPpe};
  })};
  await persistData(next);
 }
 async function toggleWinner(queenKey:string){
  if(!canEdit)return;
  const base=dataRef.current;
  const current=base.queens.find(q=>(q.id??q.name)===queenKey);
  const next:TrackRecordData={...base,queens:base.queens.map(q=>({...q,winner:(q.id??q.name)===queenKey?!current?.winner:false}))};
  await persistData(next);
 }
 async function updateEliminationOrder(queenKey:string,value:string){
  if(!canEdit)return;
  const order=value.trim()?Number(value):null;
  if(order!==null&&(!Number.isInteger(order)||order<1))return;
  const next:TrackRecordData={...dataRef.current,queens:dataRef.current.queens.map(q=>(q.id??q.name)===queenKey?{...q,elimination_tie_order:order}:q)};
  await persistData(next);
 }
 async function updateEpisodeTitle(episode:number,titleValue:string){
  if(!canEdit)return;
  const next:TrackRecordData={...dataRef.current,episodes:dataRef.current.episodes.map(ep=>ep.number===episode?{...ep,title:titleValue.trim()||("Episodio "+episode)}:ep)};
  await persistData(next);
 }
 async function updateEpisodeMetadata(episode:number,field:"subtitle"|"mini_challenge"|"maxi_challenge"|"lip_sync_song",value:string){
  if(!canEdit)return;
  const next:TrackRecordData={...dataRef.current,episodes:dataRef.current.episodes.map(ep=>ep.number===episode?{...ep,[field]:value.trim()||null}:ep)};
  await persistData(next);
 }
 async function updateCellBorder(queenKey:string,episode:number,border:string){
  if(!canEdit)return;
  const next:TrackRecordData={...dataRef.current,queens:dataRef.current.queens.map(q=>(q.id??q.name)!==queenKey?q:{...q,results:q.results.map(result=>result.episode===episode?{...result,border:border||null}:result)})};
  await persistData(next);
 }
 async function toggleCellSubtext(queenKey:string,episode:number,subtext:string){
  if(!canEdit)return;
  const next:TrackRecordData={...dataRef.current,queens:dataRef.current.queens.map(q=>(q.id??q.name)!==queenKey?q:{...q,results:q.results.map(result=>{if(result.episode!==episode)return result;const current=result.subtexts??[];const updated=current.includes(subtext)?current.filter(id=>id!==subtext):[...current,subtext];return {...result,subtexts:updated};})})};
  await persistData(next);
 }
 async function addCustomBorder(){
  const label=customBorderLabel.trim();if(!canEdit||!label)return;
  const id="CUSTOM_BORDER:"+crypto.randomUUID();
  await persistData({...dataRef.current,custom_borders:[...(dataRef.current.custom_borders??[]),{id,label,color:customBorderColor,width:3}]});setCustomBorderLabel("");
 }
 async function addCustomSubtext(){
  const label=customSubtextLabel.trim(),text=customSubtextValue.trim();if(!canEdit||!label||!text)return;
  const id="CUSTOM_SUBTEXT:"+crypto.randomUUID();
  await persistData({...dataRef.current,custom_subtexts:[...(dataRef.current.custom_subtexts??[]),{id,label,text}]});setCustomSubtextLabel("");setCustomSubtextValue("");
 }
 async function updateTableSettings(patch:NonNullable<TrackRecordData["settings"]>){
  if(!canEdit)return;await persistData({...dataRef.current,settings:{...dataRef.current.settings,...patch}});
 }
 async function reorderQueen(from:string,to:string){
  if(!canEdit||from===to)return;const queens=[...dataRef.current.queens];const a=queens.findIndex(q=>(q.id??q.name)===from),b=queens.findIndex(q=>(q.id??q.name)===to);if(a<0||b<0)return;const [moved]=queens.splice(a,1);queens.splice(b,0,moved);setDragQueenKey(null);await persistData({...dataRef.current,queens});
 }
 async function reorderEpisode(from:number,to:number){
  if(!canManageRoster||from===to)return;const episodes=[...dataRef.current.episodes];const a=episodes.findIndex(ep=>ep.number===from),b=episodes.findIndex(ep=>ep.number===to);if(a<0||b<0)return;const [moved]=episodes.splice(a,1);episodes.splice(b,0,moved);const remap=new Map(episodes.map((ep,index)=>[ep.number,index+1]));const normalizedEpisodes=episodes.map((ep,index)=>({...ep,number:index+1}));const queens=dataRef.current.queens.map(q=>({...q,results:q.results.map(result=>({...result,episode:remap.get(result.episode)??result.episode})).sort((x,y)=>x.episode-y.episode),ppe_episode_numbers:q.ppe_episode_numbers?.map(n=>remap.get(n)??n).sort((x,y)=>x-y)}));setDragEpisodeNumber(null);await persistData({...dataRef.current,episodes:normalizedEpisodes,queens});
 }
 async function undo(){const current=historyRef.current;const previous=current.past[current.past.length-1];if(!previous)return;const future=[JSON.parse(JSON.stringify(dataRef.current)) as TrackRecordData,...current.future];historyRef.current={past:current.past.slice(0,-1),future};setHistoryAvailability({canUndo:current.past.length>1,canRedo:future.length>0});setHistoryVersion(v=>v+1);await persistData(previous,false);}
 async function redo(){const current=historyRef.current;const next=current.future[0];if(!next)return;historyRef.current={past:[...current.past,JSON.parse(JSON.stringify(dataRef.current)) as TrackRecordData],future:current.future.slice(1)};setHistoryAvailability({canUndo:true,canRedo:current.future.length>1});setHistoryVersion(v=>v+1);await persistData(next,false);}
 async function toggleEpisodePpe(episode:number,counts:boolean){
  if(!canManageRoster)return;
  const base=dataRef.current;const next:TrackRecordData={...base,episodes:base.episodes.map(ep=>ep.number===episode?{...ep,counts_for_ppe:counts}:ep),queens:base.queens.map(q=>{const eligible=q.ppe_episode_numbers??base.episodes.filter(ep=>ep.counts_for_ppe!==false).map(ep=>ep.number);return {...q,ppe_episode_numbers:counts?[...new Set([...eligible,episode])]:eligible.filter(number=>number!==episode)};})};
  await persistData(next);
 }
 async function addEpisode(){
  if(!canManageRoster||dataRef.current.episodes.length>=50)return;
  const number=Math.max(0,...dataRef.current.episodes.map(ep=>ep.number))+1;
  const next:TrackRecordData={...dataRef.current,episodes:[...dataRef.current.episodes,{number,title:"Episodio "+number,counts_for_ppe:true}],queens:dataRef.current.queens.map(q=>({...q,results:[...q.results,{episode:number,placement:null}],ppe_episode_numbers:[...new Set([...(q.ppe_episode_numbers??dataRef.current.episodes.filter(ep=>ep.counts_for_ppe!==false).map(ep=>ep.number)),number])]}))};
  await persistData(next);
 }
 function requestRemoveQueen(key:string){if(canManageRoster)setPendingRemoval({type:"queen",key});}
 function requestRemoveEpisode(number:number){if(canManageRoster)setPendingRemoval({type:"episode",key:number});}
 async function confirmRemoval(){
  if(!canManageRoster||!pendingRemoval)return;
  const base=dataRef.current;
  const next:TrackRecordData=pendingRemoval.type==="queen"
   ?{...base,queens:base.queens.filter(q=>(q.id??q.name)!==pendingRemoval.key)}
   :{...base,episodes:base.episodes.filter(ep=>ep.number!==pendingRemoval.key),queens:base.queens.map(q=>({...q,results:q.results.filter(result=>result.episode!==pendingRemoval.key),ppe_episode_numbers:q.ppe_episode_numbers?.filter(number=>number!==pendingRemoval.key)}))};
  setPendingRemoval(null);await persistData(next);
 }
 async function addCatalogQueen(queen:CatalogQueen){
  if(!canManageRoster||dataRef.current.queens.some(q=>q.id===queen.id))return;
  const results=dataRef.current.episodes.map(ep=>({episode:ep.number,placement:null}));
  await persistData({...dataRef.current,queens:[...dataRef.current.queens,{id:queen.id,name:queen.name,image_url:queen.image_url,winner:false,results}]});
  setQueenSearch("");
 }
 async function addCustomQueen(){
  const name=customQueenName.trim();if(!canManageRoster||!name)return;
  let imageUrl:string|null=null;
  if(customQueenImage.trim()){
   try{const parsed=new URL(customQueenImage.trim());if(!["http:","https:"].includes(parsed.protocol))throw new Error();imageUrl=parsed.toString();}
   catch{setError("L’immagine deve essere un URL HTTP o HTTPS valido.");return;}
  }
  if(dataRef.current.queens.some(q=>q.name.toLowerCase()===name.toLowerCase())){setError("Esiste già una Queen con questo nome nella scheda.");return;}
  const queen:TrackRecordQueen={id:"custom-"+crypto.randomUUID(),name,image_url:imageUrl,winner:false,results:dataRef.current.episodes.map(ep=>({episode:ep.number,placement:null}))};
  await persistData({...dataRef.current,queens:[...dataRef.current.queens,queen]});
  setCustomQueenName("");setCustomQueenImage("");
 }
 async function addCustomPlacement(){
  const label=customPlacementLabel.trim(),score=Number(customPlacementScore);
  if(!canEdit||!label||!Number.isFinite(score)){setError("Inserisci nome e punteggio validi per il placement custom.");return;}
  const placement={placement_key:"CUSTOM:"+crypto.randomUUID(),label,score,color:customPlacementColor};
  await persistData({...dataRef.current,custom_placements:[...(dataRef.current.custom_placements??[]),placement]});
  setCustomPlacementLabel("");
 }
 async function removeCustomPlacement(key:string){
  if(!canEdit)return;
  await persistData({...dataRef.current,custom_placements:(dataRef.current.custom_placements??[]).filter(x=>x.placement_key!==key),queens:dataRef.current.queens.map(q=>({...q,results:q.results.map(result=>result.placement===key?{...result,placement:null}:result)}))});
 }
 function exportMatrix(){
  const headers=["Rank","Contestant","Photo",...data.episodes.map(ep=>[ep.number,ep.title,ep.subtitle??"",ep.mini_challenge?"Mini: "+ep.mini_challenge:"",ep.maxi_challenge?"Maxi: "+ep.maxi_challenge:"",ep.lip_sync_song?"Lipsync: "+ep.lip_sync_song:""].filter(Boolean).join(" · ")),"Final Placement","PPE"];
  return [headers,...sorted.map(queen=>[queen.calculated_rank,queen.name,queen.image_url??"",...data.episodes.map(ep=>queen.results.find(result=>result.episode===ep.number)?.placement??""),queen.winner?"WINNER":queen.final_placement??"",queen.ppe??""])];
 }
 function fileBase(){return (recordTitle||"track-record").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"track-record";}
 function downloadFile(filename:string,content:string,type:string){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const anchor=document.createElement("a");anchor.href=url;anchor.download=filename;document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);}
 function exportCsv(){const csv=exportMatrix().map(row=>row.map(value=>'"'+String(value??"").replace(/"/g,'""')+'"').join(";")).join(String.fromCharCode(13,10));downloadFile(fileBase()+".csv",String.fromCharCode(65279)+csv,"text/csv;charset=utf-8");}
 function exportExcel(){const xmlEscape=(value:unknown)=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");const rows=exportMatrix().map(row=>"<Row>"+row.map(value=>{const numeric=typeof value==="number"&&Number.isFinite(value);return '<Cell><Data ss:Type="'+(numeric?"Number":"String")+'">'+xmlEscape(value)+'</Data></Cell>';}).join("")+"</Row>").join("");const xml='<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Track Record"><Table>'+rows+"</Table></Worksheet></Workbook>";downloadFile(fileBase()+".xls",xml,"application/vnd.ms-excel;charset=utf-8");}
 async function exportPng(){if(!exportRef.current||exportBusy)return;setExportBusy(true);setError("");try{const table=exportRef.current.querySelector("table");if(!table)throw new Error("Tabella non disponibile");const image=await toPng(table,{cacheBust:true,pixelRatio:2,width:table.scrollWidth,height:table.scrollHeight,style:{overflow:"visible",maxWidth:"none",zoom:"1"}});const anchor=document.createElement("a");anchor.href=image;anchor.download=fileBase()+".png";anchor.click();}catch(e){setError("Esportazione PNG non riuscita: "+(e instanceof Error?e.message:"errore sconosciuto"));}finally{setExportBusy(false);}}
 async function shareRecord(){if(visibility!=="PUBLIC"||!socialEnabled)return;const url=window.location.href;try{if(navigator.share)await navigator.share({title:recordTitle,url});else if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(url);else{const field=document.createElement("textarea");field.value=url;document.body.appendChild(field);field.select();document.execCommand("copy");field.remove();}setShareNotice("Link della Track Record copiato o condiviso.");}catch(e){if(e instanceof Error&&e.name==="AbortError")return;setError("Non è stato possibile condividere il link.");}}
 async function deleteRecord(){if(!canEdit||deleteBusy)return;setDeleteBusy(true);setError("");const {error:deleteError}=await db.from("drag_race_track_records").delete().eq("id",recordId);if(deleteError){setError("Eliminazione non riuscita: "+deleteError.message);setDeleteBusy(false);return;}router.push("/drag-race/track-record");router.refresh();}

 useEffect(()=>{if(!canEdit)return;const onKeyDown=(event:KeyboardEvent)=>{const mod=event.metaKey||event.ctrlKey;if(!mod||event.key.toLowerCase()!=="z")return;const target=event.target as HTMLElement|null;if(target?.closest("input,textarea,select,[contenteditable=true]"))return;event.preventDefault();if(event.shiftKey)void redo();else void undo();};window.addEventListener("keydown",onKeyDown);return()=>window.removeEventListener("keydown",onKeyDown);},[canEdit,undo,redo]);
 return <main className="drag-race-page drag-race-pop-track-editor">
  <Link className="drag-back" href="/drag-race/track-record"><ArrowLeft size={16}/> Track Record</Link>
  <header className="drag-track-minimal-header"><span>{data.franchise_code??"CUSTOM"} · STAGIONE {data.season_number??"—"}</span>{canEdit?<input className="drag-track-title-input" aria-label="Titolo della scheda" value={recordTitle} onChange={e=>setRecordTitle(e.target.value)} onBlur={()=>void updateTitle()} maxLength={120}/>:<h1>{recordTitle}</h1>}{titleSaving&&<small>Salvataggio titolo…</small>}</header>
  <div className="drag-track-toolbar"><div className="drag-track-export-actions">{canEdit&&<div className="drag-track-visibility-menu"><button type="button" aria-label="Impostazioni di salvataggio e visibilità" aria-expanded={visibilityMenu} onClick={()=>setVisibilityMenu(v=>!v)}><SaveIcon size={17}/></button>{visibilityMenu&&<div><label htmlFor="drag-track-visibility">Visibilità</label><select id="drag-track-visibility" value={visibility} disabled={visibilitySaving} onChange={e=>void updateVisibility(e.target.value as "PUBLIC"|"PRIVATE")}><option value="PUBLIC">Pubblica</option><option value="PRIVATE">Privata</option></select><button type="button" onClick={()=>setVisibilityMenu(false)}>Chiudi</button></div>}</div>}<button type="button" onClick={exportCsv}><Download size={14}/> CSV</button><button type="button" onClick={exportExcel}><FileSpreadsheet size={14}/> Excel</button><button type="button" onClick={()=>window.print()}><FileText size={14}/> PDF</button>{visibility==="PUBLIC"&&socialEnabled&&<button type="button" onClick={()=>void shareRecord()}><Share2 size={14}/> Condividi</button>}{canEdit&&<button type="button" className="is-danger" onClick={()=>setDeleteOpen(true)}><Trash2 size={14}/> Elimina</button>}</div>{saving?<small><LoaderCircle className="spin" size={13}/> Salvataggio…</small>:savedAt?<small><Check size={13}/> Salvato alle {savedAt}</small>:null}{error&&<span>{error}</span>}{shareNotice&&<p className="drag-track-social-notice" role="status">{shareNotice}</p>}</div>
  {canEdit&&<section className="drag-track-table-settings"><button type="button" aria-expanded={settingsOpen} onClick={()=>setSettingsOpen(v=>!v)}>Impostazioni tabella</button>{settingsOpen&&<div className="drag-track-settings-panel"><label><input type="checkbox" checked={data.settings?.auto_fill_out!==false} onChange={e=>void updateTableSettings({auto_fill_out:e.target.checked})}/> Compila automaticamente OUT dopo una eliminazione</label><label><input type="checkbox" checked={data.settings?.show_rank!==false} onChange={e=>void updateTableSettings({show_rank:e.target.checked})}/> Mostra Rank</label><label><input type="checkbox" checked={data.settings?.show_photos!==false} onChange={e=>void updateTableSettings({show_photos:e.target.checked})}/> Mostra fotografie</label><label>Dimensione testo <input type="range" min="9" max="18" value={data.settings?.font_size??12} onChange={e=>void updateTableSettings({font_size:Number(e.target.value)})}/></label><label>Spaziatura celle <input type="range" min="4" max="16" value={data.settings?.cell_padding??9} onChange={e=>void updateTableSettings({cell_padding:Number(e.target.value)})}/></label><label>Dimensione foto <input type="range" min="40" max="110" value={data.settings?.photo_size??78} onChange={e=>void updateTableSettings({photo_size:Number(e.target.value)})}/></label><label>Font <select value={data.settings?.table_font??"Arial, sans-serif"} onChange={e=>void updateTableSettings({table_font:e.target.value})}><option value="Arial, sans-serif">Arial</option><option value="Inter, sans-serif">Inter</option><option value="Georgia, serif">Georgia</option><option value="system-ui, sans-serif">System</option></select></label></div>}</section>}
  {canEdit&&<section className="drag-track-addons-panel"><div><strong>Borders</strong><input value={customBorderLabel} onChange={e=>setCustomBorderLabel(e.target.value)} placeholder="Nuovo bordo"/><input type="color" value={customBorderColor} onChange={e=>setCustomBorderColor(e.target.value)}/><button type="button" onClick={()=>void addCustomBorder()}>Aggiungi</button></div><div><strong>Subtexts</strong><input value={customSubtextLabel} onChange={e=>setCustomSubtextLabel(e.target.value)} placeholder="Etichetta"/><input value={customSubtextValue} onChange={e=>setCustomSubtextValue(e.target.value)} placeholder="Testo da mostrare"/><button type="button" onClick={()=>void addCustomSubtext()}>Aggiungi</button></div></section>}
  {canManageRoster&&<section className="drag-track-section drag-track-editor-tools">
   <div className="drag-track-section-head"><div><span>ROSTER</span><h2>Gestisci le Queen</h2></div></div>
   <div className="drag-track-roster-add"><div><input value={queenSearch} onChange={e=>setQueenSearch(e.target.value)} placeholder="Cerca una Queen nel catalogo"/>{queenSearch.trim()&&<div className="drag-track-roster-options">{filteredQueenOptions.map(q=><button type="button" key={q.id} disabled={data.queens.some(existing=>existing.id===q.id)} onClick={()=>void addCatalogQueen(q)}>{q.name}{data.queens.some(existing=>existing.id===q.id)?" · già presente":" · Aggiungi"}</button>)}{filteredQueenOptions.length===0&&<small>Nessuna Queen trovata nel catalogo.</small>}</div>}</div>
    <div className="drag-track-custom-queen-inline"><input value={customQueenName} onChange={e=>setCustomQueenName(e.target.value)} placeholder="Nome Queen custom"/><input type="url" value={customQueenImage} onChange={e=>setCustomQueenImage(e.target.value)} placeholder="URL immagine facoltativo"/><button type="button" onClick={()=>void addCustomQueen()}><Plus size={14}/> Aggiungi custom</button></div>
   </div>
   <div className="drag-track-custom-placement"><strong>Placement personalizzati</strong><div><input value={customPlacementLabel} onChange={e=>setCustomPlacementLabel(e.target.value)} placeholder="Nome placement"/><input type="number" step="0.1" min="-100" max="100" value={customPlacementScore} onChange={e=>setCustomPlacementScore(e.target.value)} aria-label="Punteggio PPE"/><input type="color" value={customPlacementColor} onChange={e=>setCustomPlacementColor(e.target.value)} aria-label="Colore placement"/><button type="button" onClick={()=>void addCustomPlacement()}><Plus size={14}/> Aggiungi</button></div>{(data.custom_placements??[]).map(rule=><span key={rule.placement_key} style={{backgroundColor:rule.color}}>{rule.label} · {rule.score.toFixed(1)}<button type="button" aria-label={"Rimuovi "+rule.label} onClick={()=>void removeCustomPlacement(rule.placement_key)}><X size={12}/></button></span>)}</div>
  </section>}

  {pendingRemoval&&<div className="drag-track-confirm-remove"><span>{pendingRemoval.type==="queen"?"Rimuovere questa Queen e tutti i suoi risultati?":"Rimuovere questo episodio e i relativi risultati?"}</span><button type="button" onClick={()=>setPendingRemoval(null)}>Annulla</button><button type="button" onClick={()=>void confirmRemoval()}>Conferma</button></div>}
  {canManageRoster&&<div className="drag-track-add-episode"><button type="button" onClick={()=>void addEpisode()} disabled={data.episodes.length>=50}><Plus size={14}/> Aggiungi episodio</button></div>}
  <div className="drag-track-export-capture" ref={exportRef}><section className="drag-track-table-wrap"><table className="drag-track-table drag-track-reference-table" style={{zoom:zoom/100,fontFamily:data.settings?.table_font??"Arial, sans-serif"}}><thead><tr>{data.settings?.show_rank!==false&&<th>Rank</th>}<th>Contestant</th>{data.settings?.show_photos!==false&&<th>Photo</th>}{data.episodes.map(ep=><th key={ep.number} data-episode={ep.number} draggable={canManageRoster} onDragStart={()=>setDragEpisodeNumber(ep.number)} onDragOver={e=>{if(dragEpisodeNumber!==null)e.preventDefault();}} onDrop={e=>{e.preventDefault();if(dragEpisodeNumber!==null)void reorderEpisode(dragEpisodeNumber,ep.number);}}><span>{ep.number}</span>{canEdit?<><input className="drag-track-episode-title" aria-label={"Titolo episodio "+ep.number} defaultValue={ep.title} onBlur={e=>void updateEpisodeTitle(ep.number,e.target.value)}/><input className="drag-track-episode-subtitle" aria-label={"Sottotitolo episodio "+ep.number} defaultValue={ep.subtitle??""} placeholder="Sottotitolo" onBlur={e=>void updateEpisodeMetadata(ep.number,"subtitle",e.target.value)}/><input className="drag-track-episode-meta" aria-label={"Mini challenge episodio "+ep.number} defaultValue={ep.mini_challenge??""} placeholder="Mini challenge" onBlur={e=>void updateEpisodeMetadata(ep.number,"mini_challenge",e.target.value)}/><input className="drag-track-episode-meta" aria-label={"Maxi challenge episodio "+ep.number} defaultValue={ep.maxi_challenge??""} placeholder="Maxi challenge" onBlur={e=>void updateEpisodeMetadata(ep.number,"maxi_challenge",e.target.value)}/><input className="drag-track-episode-meta" aria-label={"Lipsync episodio "+ep.number} defaultValue={ep.lip_sync_song??""} placeholder="Lipsync song" onBlur={e=>void updateEpisodeMetadata(ep.number,"lip_sync_song",e.target.value)}/>{canManageRoster&&<label className="drag-track-episode-ppe"><input type="checkbox" checked={ep.counts_for_ppe!==false} onChange={e=>void toggleEpisodePpe(ep.number,e.target.checked)}/> PPE</label>}{canManageRoster&&<button type="button" className="drag-track-remove-episode" aria-label={"Rimuovi episodio "+ep.number} onClick={()=>requestRemoveEpisode(ep.number)}><X size={11}/></button>}</>:<><small>{ep.title}</small>{ep.subtitle&&<small>{ep.subtitle}</small>}{(ep.mini_challenge||ep.maxi_challenge||ep.lip_sync_song)&&<div className="drag-track-episode-challenges">{ep.mini_challenge&&<small>Mini: {ep.mini_challenge}</small>}{ep.maxi_challenge&&<small>Maxi: {ep.maxi_challenge}</small>}{ep.lip_sync_song&&<small>Lipsync: {ep.lip_sync_song}</small>}</div>}</>}</th>)}<th>Final Placement</th><th>PPE</th></tr></thead><tbody>{sorted.map(queen=><tr key={queen.id??queen.name} className={queen.eliminated?"is-eliminated":""} draggable={canEdit} onDragStart={()=>setDragQueenKey(queen.id??queen.name)} onDragOver={e=>{if(dragQueenKey)e.preventDefault();}} onDrop={e=>{e.preventDefault();if(dragQueenKey)void reorderQueen(dragQueenKey,queen.id??queen.name);}}>
{data.settings?.show_rank!==false&&<td className="drag-track-rank"><span className="drag-track-row-grip"><GripVertical size={13}/></span>{queen.calculated_rank}</td>}
<td className="drag-track-contestant"><strong>{queen.id&&!queen.id.startsWith("custom-")?<Link href={"/drag-race/queens/"+queen.id}>{queen.name}</Link>:queen.name}</strong>{canManageRoster&&<button type="button" className="drag-track-remove-queen" onClick={()=>requestRemoveQueen(queen.id??queen.name)}><Trash2 size={11}/> Rimuovi</button>}</td>
{data.settings?.show_photos!==false&&<td className="drag-track-photo">{queen.image_url?<Image src={queen.image_url} alt={queen.name} width={72} height={72} unoptimized style={{width:data.settings?.photo_size??78,height:data.settings?.photo_size??78}}/>:<span className="drag-track-queen-initial">{queen.name.slice(0,1).toUpperCase()}</span>}</td>}
{data.episodes.map(ep=>{const result=queen.results.find(x=>x.episode===ep.number);const value=result?.placement??"";const rule=availableRules.find(x=>x.placement_key===value);const presentation=getQuintPlacementPresentation(value,ep.number,data.queens,availableRules);const border=availableBorders.find(x=>x.id===result?.border);const subtexts=(result?.subtexts??[]).map(id=>availableSubtexts.find(item=>item.id===id)).filter(Boolean);const cellKey=(queen.id??queen.name)+":"+ep.number;return <td key={ep.number} style={{border:border?border.width+"px solid "+border.color:undefined,fontSize:data.settings?.font_size??12,padding:data.settings?.cell_padding??9}}>{canEdit?<><details className="drag-track-placement-picker" open={openPlacement===cellKey} onToggle={e=>{if((e.currentTarget as HTMLDetailsElement).open&&openPlacement!==cellKey)setOpenPlacement(cellKey);}}><summary style={value!=="OUT"?{backgroundColor:presentation.color,color:presentation.textColor,fontWeight:presentation.bold?700:400}:undefined}>{value==="OUT"?"OUT":presentation.label||rule?.label||(value.trim()||"—")}</summary><div className="drag-track-placement-palette"><button type="button" onClick={()=>{void updatePlacement(queen.id??queen.name,ep.number,"");setOpenPlacement(null);}}>—</button>{availableRules.map(x=><button type="button" key={x.placement_key} style={{backgroundColor:x.color}} onClick={()=>{void updatePlacement(queen.id??queen.name,ep.number,x.placement_key);setOpenPlacement(null);}}>{x.label}</button>)}</div></details><div className="drag-track-cell-addons"><select aria-label="Bordo cella" value={result?.border??""} onChange={e=>void updateCellBorder(queen.id??queen.name,ep.number,e.target.value)}><option value="">Border —</option>{availableBorders.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select><details><summary>Subtext</summary><div>{availableSubtexts.map(item=><label key={item.id}><input type="checkbox" checked={(result?.subtexts??[]).includes(item.id)} onChange={()=>void toggleCellSubtext(queen.id??queen.name,ep.number,item.id)}/>{item.label}</label>)}</div></details></div>{subtexts.map(item=><small className="drag-track-cell-subtext" key={item!.id}>{item!.text}</small>)}</>:<><span style={{fontWeight:presentation.bold?700:400}}>{value==="OUT"?"OUT":presentation.label||rule?.label||(value.trim()||"—")}</span>{subtexts.map(item=><small className="drag-track-cell-subtext" key={item!.id}>{item!.text}</small>)}</>}</td>;})}
<td className="drag-track-final-placement">{canEdit?<details className="drag-track-placement-picker" open={openPlacement==="final-"+(queen.id??queen.name)} onToggle={e=>{if((e.currentTarget as HTMLDetailsElement).open)setOpenPlacement("final-"+(queen.id??queen.name));}}><summary style={{backgroundColor:queen.winner?"#f5d547":queen.final_placement==="RUNNER_UP"?"#c5c7ce":queen.final_placement==="THIRD"?"#cd9870":queen.final_placement==="MISS_CON"?"#00d9df":queen.final_placement==="OUT"||queen.final_placement==="ELIMINATED"?"#f33":queen.final_placement==="GUEST"?"#ddd":"#a8d7e8",color:"#111"}}>{queen.final_placement==="RUNNER_UP"?"2nd":queen.final_placement==="THIRD"?"3rd":queen.winner?"WINNER":queen.final_placement??"—"}</summary><div className="drag-track-placement-palette">{[["WINNER","WINNER","#f5d547"],["RUNNER_UP","2nd","#c5c7ce"],["THIRD","3rd","#cd9870"],["4TH","4th","#a8d7e8"],["5TH","5th","#a8d7e8"],["6TH","6th","#a8d7e8"],["7TH","7th","#a8d7e8"],["8TH","8th","#a8d7e8"],["9TH","9th","#a8d7e8"],["10TH","10th","#a8d7e8"],["MISS_CON","MISS CON","#00d9df"],["GUEST","GUEST","#ddd"],["OUT","OUT","#f33"],["ELIMINATED","ELIMINATED","#f33"]].map(([value,label,color])=><button type="button" key={value} style={{backgroundColor:color}} onClick={()=>{void persistData({...dataRef.current,queens:dataRef.current.queens.map(q=>(q.id??q.name)===(queen.id??queen.name)?{...q,final_placement:value==="WINNER"?null:value,winner:value==="WINNER"}:q)});setOpenPlacement(null);}}>{label}</button>)}</div></details>:<strong>{queen.winner?"WINNER":queen.final_placement??"—"}</strong>}</td><td className="drag-track-ppe">{ppe(queen.ppe)}</td></tr>)}</tbody></table></section>
</div>
  <section className="drag-track-queen-details">{sorted.map(q=><article key={q.id??q.name} className={queenExpanded===(q.id??q.name)?"is-open":""}><button type="button" className="drag-track-queen-detail-toggle" aria-expanded={queenExpanded===(q.id??q.name)} onClick={()=>setQueenExpanded(v=>v===(q.id??q.name)?null:(q.id??q.name))}>{q.image_url?<Image src={q.image_url} alt={q.name} width={66} height={66} unoptimized/>:<span className="drag-track-queen-initial">{q.name.slice(0,1)}</span>}<strong>{q.name}</strong><small>{q.winner?"WINNER":q.final_placement??"Queen"} · PPE {ppe(q.ppe)}</small></button>{queenExpanded===(q.id??q.name)&&<div className="drag-track-queen-detail-body">{q.results.slice().sort((a,b)=>a.episode-b.episode).map(result=><span key={result.episode}>Ep. {result.episode}: {availableRules.find(rule=>rule.placement_key===result.placement)?.label??result.placement??"—"}</span>)}</div>}</article>)}</section>
  <div className="drag-track-table-controls"><div className="drag-track-history-actions" data-version={historyVersion}><button type="button" aria-label="Annulla" disabled={!historyAvailability.canUndo||saving} onClick={()=>void undo()}><Undo2 size={16}/></button><button type="button" aria-label="Ripeti" disabled={!historyAvailability.canRedo||saving} onClick={()=>void redo()}><Redo2 size={16}/></button></div><div><button type="button" aria-label="Riduci zoom" onClick={()=>setZoom(v=>Math.max(50,v-10))}><ZoomOut size={17}/></button><span>{zoom}%</span><button type="button" aria-label="Aumenta zoom" onClick={()=>setZoom(v=>Math.min(150,v+10))}><ZoomIn size={17}/></button></div><div className="drag-track-bottom-actions"><button type="button" disabled={saving||exportBusy} onClick={()=>void exportPng()}>{exportBusy?<LoaderCircle size={15}/>:<Download size={15}/>} Esporta tabella PNG</button><button type="button" disabled={saving} onClick={()=>{void persistData(dataRef.current);}}><Save size={15}/> Salva Track Record</button></div></div>
  <TrackRecordSocial recordId={recordId} ownerId={ownerId} userId={userId} canModerate={canModerateComments} socialEnabled={socialEnabled}/>
  <Dialog open={deleteOpen} onClose={()=>setDeleteOpen(false)} overlayClassName="renqd-report-overlay" className="report-renq-dialog renqd-report-dialog" ariaLabel="Elimina Track Record"><div className="report-renq-dialog-head"><div><span>ELIMINAZIONE DEFINITIVA</span><strong>Eliminare questa Track Record?</strong></div><button type="button" aria-label="Chiudi" onClick={()=>setDeleteOpen(false)}>×</button></div><p>La scheda e i relativi commenti saranno eliminati definitivamente. La vincitrice verrà rimossa anche dalla Hall of Fame.</p><div className="report-renq-dialog-actions"><button type="button" className="is-quiet" onClick={()=>setDeleteOpen(false)}>Annulla</button><button type="button" disabled={deleteBusy} onClick={()=>void deleteRecord()}>{deleteBusy?<LoaderCircle size={14} className="spin"/>:<Trash2 size={14}/>} Elimina definitivamente</button></div></Dialog>
 </main>;
}
