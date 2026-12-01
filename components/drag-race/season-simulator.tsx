"use client";
import {useMemo,useRef,useState} from "react";
import {toJpeg,toPng} from "html-to-image";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";
import {FranchisePicker} from "@/components/drag-race/franchise-picker";
import {QueenCatalogImage} from "@/components/drag-race/queen-catalog-image";
import {sortTrackRecordQueens,type TrackRecordPlacementScore} from "@/lib/drag-race/track-record";
import {fetchDynamicLipsyncs,type DynamicLipsync} from "@/lib/drag-race/lipsync-source";
import {ArrowLeft,ArrowRight,Check,Crown,LoaderCircle,Music2,Plus,RefreshCw,Save,Shuffle,Trash2,Upload} from "lucide-react";

type Queen={id:string;name:string;aliases:string[];image_url:string|null;image_path?:string|null;franchiseCodes:string[];custom?:boolean};
type Franchise={code:string;name:string;region?:string;flag?:string;usage_count?:number};
type SeasonOption={id:string;franchise_code:string;season_number:number;year:number|null;name:string;cast_ids:string[]};
type Song=DynamicLipsync;
type Relationship={id:string;a:string;b:string;type:string;strength:number;history:string[]};
type Placement="WIN"|"HIGH"|"SAFE"|"LOW"|"BTM2"|"ELIM";
type SimEpisode={
 number:number;title:string;challenge:string;miniChallenge:string|null;miniChallengeWinnerId:string|null;miniReward:string|null;narrative:string;judgeFormat:string;eliminatedId:string|null;
 placements:Record<string,Placement>;comments:Record<string,string>;challengeWinnerId:string;
 bottomIds:string[];savedQueenId:string|null;songId:string|null;song:Song|null;lipsyncWinnerId:string|null;immuneId:string|null;
 goldenBeaverSaveId:string|null;outcome:"ELIMINATION"|"DOUBLE_SHANTAY"|"DOUBLE_SASHAY"|"NO_ELIMINATION";
 eliminatedIds:string[];untucked:boolean;completed:boolean;
};
type SavedSummary={id:string;title:string;created_at:string;statistics:Record<string,unknown>};
type Props={userId:string;franchises:Franchise[];seasons:SeasonOption[];queens:Queen[];savedSeasons:SavedSummary[];scoringRules:TrackRecordPlacementScore[]};
const CHALLENGES=["Design challenge","Ball","Snatch Game","Acting challenge","Comedy challenge","Roast","Rusical","Girl groups","Improv","Branding challenge","Makeover","Sewing challenge","Advert challenge","Talent show","Interview"];
const MINI=["Reading challenge","Photo shoot","Mini ball","Dance challenge","Improv rapido","Quiz backstage","Runway sprint"];
const RELATIONS=["Amiche","Alleate","Rivali","Nemiche","Ex","Mentor e protetta","Crush","Familiari","In competizione"];
const shuffle=<T,>(items:T[])=>{const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};
const pick=<T,>(items:T[])=>items.length?items[Math.floor(Math.random()*items.length)]:undefined;
const comments=["Una performance precisa, carismatica e memorabile.","Il look racconta una storia, ma l'esecuzione può crescere.","Hai centrato il brief con personalità.","C'è un'idea forte, serve più controllo sul risultato.","La tua presenza scenica ha dominato la stanza.","Un risultato altalenante: alcuni momenti brillano, altri meno."];
const blankConfig={queenCount:"12",customCount:"12",premiereFormat:"STANDARD",returningFormat:"NONE",seasonFormat:"STANDARD",finaleFormat:"TOP3",finalistCount:"3",episodeCount:"10",doubleShantay:true,doubleSashay:false,challengeRiggory:false,lipsyncRiggory:false,immunity:false,goldenBeaver:false,fameGames:false,chocolateBar:false,chocolateMode:"RANDOM",chocolateQueenId:"",miniMode:"EVERY_EPISODE",judgeFormat:"STANDARD",untucked:true};
export function DragRaceSeasonSimulator({userId,franchises,seasons,queens,savedSeasons,scoringRules}:Props){
 const db=useMemo(()=>createClient(),[]);
 const [stage,setStage]=useState<"setup"|"cast"|"relationships"|"episodes"|"finale"|"saved">("setup");const [episodeStep,setEpisodeStep]=useState(0);const [lipsyncStarted,setLipsyncStarted]=useState(false);const [lipsyncReady,setLipsyncReady]=useState(false);const episodeAudioRef=useRef<HTMLAudioElement|null>(null);const finaleAudioRef=useRef<HTMLAudioElement|null>(null);const lipsyncTimerRef=useRef<number|null>(null);const finaleTimerRef=useRef<number|null>(null);
 const [config,setConfig]=useState({...blankConfig});
 const [selectedFranchises,setSelectedFranchises]=useState(franchises.map(x=>x.code));
 const [castMode,setCastMode]=useState<"RANDOM"|"CUSTOM"|"BY_SEASON">("RANDOM");
 const [cast,setCast]=useState<Queen[]>([]);
 const [castSlots,setCastSlots]=useState<Array<Queen|null>>([]);
 const [editingCastSlot,setEditingCastSlot]=useState<number|null>(null);
 const [selectedIds,setSelectedIds]=useState<string[]>([]);
 const [seasonId,setSeasonId]=useState("");
 const [queenSearch,setQueenSearch]=useState("");
 const [customName,setCustomName]=useState("");
 const [customImageUrl,setCustomImageUrl]=useState("");
 const [customQueens,setCustomQueens]=useState<Queen[]>([]);
 const [uploading,setUploading]=useState(false);
 const [relationshipMode,setRelationshipMode]=useState<"RANDOM"|"MANUAL">("RANDOM");
 const [relationships,setRelationships]=useState<Relationship[]>([]);
 const [pairA,setPairA]=useState("");
 const [pairB,setPairB]=useState("");
 const [pairType,setPairType]=useState("Rivali");
 const [pairStrength,setPairStrength]=useState(55);
 const [bottomSaveMode,setBottomSaveMode]=useState<"NONE"|"MANUAL">("NONE");
 const [eliminationChoiceMode,setEliminationChoiceMode]=useState<"NONE"|"MANUAL">("NONE");
 const [showAbandonConfirm,setShowAbandonConfirm]=useState(false);
 const [usedSongIds,setUsedSongIds]=useState<string[]>([]);
 const [finaleSong,setFinaleSong]=useState<Song|null>(null);
 const [finaleLipsyncStarted,setFinaleLipsyncStarted]=useState(false);
 const [finaleLipsyncReady,setFinaleLipsyncReady]=useState(false);
 const [finaleManualPick,setFinaleManualPick]=useState(false);
 const [sessionId,setSessionId]=useState<string|null>(null);
 const [activeIds,setActiveIds]=useState<string[]>([]);
 const [eliminatedIds,setEliminatedIds]=useState<string[]>([]);
 const [episodes,setEpisodes]=useState<SimEpisode[]>([]);
 const [episodeNumber,setEpisodeNumber]=useState(1);\n const [storyExpanded,setStoryExpanded]=useState(false);
 const [currentEpisode,setCurrentEpisode]=useState<SimEpisode|null>(null);
 const [finalists,setFinalists]=useState<string[]>([]);
  const [winnerId,setWinnerId]=useState("");
 const [runnerUpId,setRunnerUpId]=useState("");
 const [thirdId,setThirdId]=useState("");
 const [title,setTitle]=useState("");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 const [savedId,setSavedId]=useState<string|null>(null);const trackRecordExportRef=useRef<HTMLDivElement|null>(null);const [exportBusy,setExportBusy]=useState(false);const [renqSaving,setRenqSaving]=useState(false);const [renqUrl,setRenqUrl]=useState<string|null>(null);
 const [returningUsed,setReturningUsed]=useState(false);
 const [fameScores,setFameScores]=useState<Record<string,number>>({});
 const [chocolateUsed,setChocolateUsed]=useState(false);
 const [premiereGroupTwo,setPremiereGroupTwo]=useState<string[]>([]);
 const [premiereSurvivors,setPremiereSurvivors]=useState<string[]>([]);

 const pool=useMemo(()=>queens.filter(q=>q.franchiseCodes.some(c=>selectedFranchises.includes(c))),[queens,selectedFranchises]);
 const selectedSeason=seasons.find(s=>s.id===seasonId);
 const customCount=Math.max(4,Math.min(32,Number(config.customCount)||4));
 const desired=castMode==="BY_SEASON"&&selectedSeason?selectedSeason.cast_ids.length:config.queenCount==="CUSTOM"?customCount:Number(config.queenCount);
 const seasonCast:Queen[]=selectedSeason?selectedSeason.cast_ids.map((id:string)=>queens.find(q=>q.id===id)).filter((q):q is Queen=>Boolean(q)):[];
 const suggestions=queenSearch.trim()?pool.filter(q=>q.name.toLowerCase().includes(queenSearch.toLowerCase())||(q.aliases??[]).some(a=>a.toLowerCase().includes(queenSearch.toLowerCase()))).slice(0,12):[];
 const queenMap=useMemo(()=>new Map([...queens,...customQueens].map(q=>[q.id,q])),[queens,customQueens]);
 const currentCast=cast.length?cast:castMode==="BY_SEASON"?seasonCast:[...queens.filter(q=>selectedIds.includes(q.id)),...customQueens.filter(q=>selectedIds.includes(q.id))];
 const setSetting=(key:keyof typeof blankConfig,value:string|boolean)=>setConfig(old=>{
  if(key==="episodeCount"){const count=Math.max(4,Math.min(20,Math.round(Number(value)||10)));return {...old,episodeCount:String(count)};}
  if(key==="finalistCount"){const count=Math.max(2,Math.min(4,Math.round(Number(value)||3)));return {...old,finalistCount:String(count)};}
  if(key==="finaleFormat"){
   const defaults:Record<string,string>={TOP2:"2",TOP3:"3",TOP4:"4",POINTS:"3",LIPSYNC:"2"};
   return {...old,[key]:String(value),finalistCount:defaults[String(value)]??old.finalistCount};
  }
  return {...old,[key]:value};
 });
 function rankQueensForFinale(ids:string[],rows:SimEpisode[],format:string){
  const scoreMap=new Map(scoringRules.map(rule=>[rule.placement_key,Number(rule.score)]));
  return ids.map(id=>{
   const values=rows.map(ep=>ep.placements[id]).filter((placement):placement is Placement=>Boolean(placement)&&scoreMap.has(placement)).map(placement=>scoreMap.get(placement)??0);
   const ppe=values.length?values.reduce((sum,value)=>sum+value,0)/values.length:0;
   const wins=rows.filter(ep=>ep.challengeWinnerId===id).length;
   return{id,ppe,wins};
  }).sort((a,b)=>format==="POINTS"?(b.ppe-a.ppe)||(b.wins-a.wins):(b.wins-a.wins)||(b.ppe-a.ppe)).map(row=>row.id);
 }

 function toggleQueen(id:string){setSelectedIds(old=>{if(old.includes(id))return old.filter(x=>x!==id);if(old.length>=desired)return old;return[...old,id];});}
 function randomCast(){const list=shuffle(pool).slice(0,desired);setCast(list);setCastSlots(list);setSelectedIds(list.map(q=>q.id));setEditingCastSlot(null);}
 function removeCastQueen(slot:number){const next=castSlots.map((queen,index)=>index===slot?null:queen);setCastSlots(next);setCast(next.filter((queen):queen is Queen=>Boolean(queen)));setSelectedIds(next.flatMap(queen=>queen?[queen.id]:[]));setEditingCastSlot(null);setQueenSearch("");}
 function addQueenToCastSlot(slot:number,id:string){const replacement=queenMap.get(id);if(!replacement||castSlots.some(queen=>queen?.id===id))return;const next=[...castSlots];next[slot]=replacement;setCastSlots(next);setCast(next.filter((queen):queen is Queen=>Boolean(queen)));setSelectedIds(next.flatMap(queen=>queen?[queen.id]:[]));setEditingCastSlot(null);setQueenSearch("");}
 function addRandomQueenToSlot(slot:number){const replacement=pick(pool.filter(queen=>!castSlots.some(item=>item?.id===queen.id)));if(replacement)addQueenToCastSlot(slot,replacement.id);}
 async function addCustomQueen(file?:File){
  const name=customName.trim();if(!name){setNotice("Inserisci il nome della Queen custom.");return;}
  if(selectedIds.length>=desired){setNotice("Hai già raggiunto il numero di Queen previsto.");return;}
  setUploading(true);setNotice("");
  try{
   let imageUrl=customImageUrl.trim()||null;let imagePath:string|null=null;
   if(file){
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024)throw new Error("Usa un'immagine JPG, PNG o WebP fino a 8 MB.");
    const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
    imagePath=userId+"/drag-race-season/"+crypto.randomUUID()+"."+ext;
    const {error}=await db.storage.from("profile-media").upload(imagePath,file,{contentType:file.type,upsert:false});
    if(error)throw error;
    const {data:signed,error:signedError}=await db.storage.from("profile-media").createSignedUrl(imagePath,60*60*24*7);
    if(signedError)throw signedError;imageUrl=signed?.signedUrl??null;
   }
   const queen:Queen={id:"custom-"+crypto.randomUUID(),name,aliases:[],image_url:imageUrl,image_path:imagePath,franchiseCodes:["CUSTOM"],custom:true};
   setCustomQueens(old=>[...old,queen]);setSelectedIds(old=>[...old,queen.id]);setCustomName("");setCustomImageUrl("");
  }catch(e){setNotice(e instanceof Error?e.message:"Impossibile aggiungere la Queen.");}
  finally{setUploading(false);}
 }
 function buildRandomRelationships(list:Queen[]){
  const pairs:Array<[Queen,Queen]>=[];
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)pairs.push([list[i],list[j]]);
  const edgeCount=Math.min(pairs.length,Math.max(list.length,Math.ceil(list.length*1.65)));
  return shuffle(pairs).slice(0,edgeCount).map(([a,b])=>({id:crypto.randomUUID(),a:a.id,b:b.id,type:pick(RELATIONS)??"Rivali",strength:Math.floor(Math.random()*66)+25,history:["Relazione iniziale"]}));
 }
 function addRelationship(){if(!pairA||!pairB||pairA===pairB||relationships.some(r=>(r.a===pairA&&r.b===pairB)||(r.a===pairB&&r.b===pairA))){setNotice("Seleziona due Queen diverse e non già collegate.");return;}setRelationships(old=>[...old,{id:crypto.randomUUID(),a:pairA,b:pairB,type:pairType,strength:pairStrength,history:["Relazione iniziale"]}]);setPairA("");setPairB("");setPairStrength(55);}
 function episodeTitle(challenge:string,number:number){
  const titles:Record<string,string[]>={"Design challenge":["The Art of the Drag","Sew What?","A Look to Kill"],"Ball":["Category Is… Extravaganza","The Ball Is Back","Serving Three Looks"],"Snatch Game":["The Snatch Game of Herstory","Impersonation Nation"],"Acting challenge":["Lights, Camera, Drag!","The Werk Room Players"],"Comedy challenge":["Make ’Em Laugh","The Comedy Queens"],"Roast":["Reading Is Fundamental","The Queens Have Jokes"],"Rusical":["The Rusical Is Coming","All That Jazz"],"Girl groups":["The Queens Are in Harmony","Girl Group Goals"],"Improv":["Improv, Baby!","No Script, Just Slay"],"Branding challenge":["Sell It, Queen","The Brand New You"],"Makeover":["Family Resemblance","Drag Family Values"],"Sewing challenge":["Stitch Please","Sew Fierce"],"Advert challenge":["The Dragvertising Agency","Sell the Fantasy"],"Talent show":["Show Us What You Got","The Talent Is Real"],"Interview":["The Interview Room","Talk the Talk"]};
  return (pick(titles[challenge]??["The Werk Room Diaries"])??"The Werk Room Diaries")+" · Episode "+number;
 }
 function challengeDescription(challenge:string){
  const descriptions:Record<string,string>={"Design challenge":"Le Queen devono trasformare materiali e idee in un look originale, dimostrando tecnica, visione e personalità in passerella.","Ball":"Tre categorie, tre occasioni per raccontare una storia attraverso silhouette, styling e una creazione realizzata in Werk Room.","Snatch Game":"Le concorrenti devono improvvisare nei panni di una celebrità, conquistando le risate senza perdere il personaggio.","Acting challenge":"Una scena corale mette alla prova memoria, tempi comici, presenza scenica e capacità di lavorare in ensemble.","Comedy challenge":"È il momento di scrivere e interpretare materiale originale davanti a un pubblico difficile da conquistare.","Roast":"Le Queen salgono sul palco per un roast senza filtri: battute precise, tempi perfetti e letture memorabili.","Rusical":"Voce, coreografia e interpretazione si fondono in un numero musicale originale.","Girl groups":"Le concorrenti devono creare strofe, coreografie e armonie, poi dominare il palco come un vero gruppo pop.","Improv":"Nessun copione e nessuna rete di sicurezza: le Queen devono improvvisare e trasformare ogni imprevisto in spettacolo.","Branding challenge":"Ogni concorrente deve costruire un'identità riconoscibile e venderla con una presentazione convincente.","Makeover":"Le Queen devono creare una famiglia drag coordinata, dimostrando tecnica e una vera somiglianza di stile.","Sewing challenge":"Ago, filo e creatività: il look deve nascere in Werk Room e arrivare in passerella pronto a stupire.","Advert challenge":"Le concorrenti ideano una campagna pubblicitaria capace di vendere un prodotto con carisma e originalità.","Talent show":"Il palco è tutto loro: ogni Queen presenta il talento che meglio racconta la propria identità drag.","Interview":"Le concorrenti affrontano un'intervista dal vivo, mettendo alla prova ascolto, spontaneità e capacità di brillare sotto pressione."};
  return descriptions[challenge]??"Le Queen affrontano una prova che mette alla prova creatività, carisma e capacità di adattarsi.";
 }
 function relationshipStory(rel:Relationship){
  const a=queenMap.get(rel.a)?.name??"Una Queen",b=queenMap.get(rel.b)?.name??"un'altra Queen";
  const stories:Record<string,string[]>={"Amiche":[a+" e "+b+" si cercano in Werk Room e si sostengono, ma la competizione inizia a mettere alla prova la loro amicizia.","Tra "+a+" e "+b+" nasce un'intesa sincera: si confidano strategie e paure."],"Alleate":[a+" e "+b+" decidono di fare squadra, condividendo informazioni e proteggendosi a vicenda.","L'alleanza tra "+a+" e "+b+" diventa sempre più evidente e le altre concorrenti iniziano a notarla."],"Rivali":[a+" e "+b+" si contendono ogni occasione per brillare. Una frecciata in Werk Room riaccende la rivalità.","La competizione tra "+a+" e "+b+" si fa personale: entrambe vogliono dimostrare di essere la migliore."],"Nemiche":[a+" e "+b+" non riescono più a nascondere l'antipatia. Un commento tagliente trasforma il backstage in un campo di battaglia.","Una discussione tra "+a+" e "+b+" divide il Werk Room e costringe le altre Queen a prendere posizione."],"Ex":[a+" e "+b+" cercano di mantenere le distanze, ma il passato torna a galla proprio nel momento peggiore.","Il rapporto irrisolto tra "+a+" e "+b+" riemerge durante una conversazione in Werk Room."],"Mentor e protetta":[a+" guida "+b+" nella preparazione, ma la protetta vuole dimostrare di poter brillare da sola.","Il legame tra "+a+" e "+b+" cambia: la Queen più giovane reclama il proprio spazio."],"Crush":[a+" e "+b+" si scambiano attenzioni e sguardi complici, attirando la curiosità delle altre concorrenti.","Un momento tenero tra "+a+" e "+b+" diventa il gossip della giornata."],"Familiari":[a+" e "+b+" condividono un legame profondo, ma le aspettative reciproche rendono tutto più intenso.","La complicità familiare tra "+a+" e "+b+" viene messa alla prova dalla gara."],"In competizione":[a+" e "+b+" puntano allo stesso obiettivo e nessuna delle due è disposta a fare un passo indietro.","La sfida diretta tra "+a+" e "+b+" accende il Werk Room."]};
  const options=stories[rel.type]??[a+" e "+b+" vivono un nuovo momento decisivo del loro rapporto."];const seed=rel.id.split("").reduce((sum,char)=>sum+char.charCodeAt(0),0);return options[seed%options.length]??options[0];
 }
 function buildEpisodeNarrative(number:number,challenge:string,active:string[]){
  const names=shuffle(active.map(id=>queenMap.get(id)?.name).filter((name):name is string=>Boolean(name))).slice(0,3);
  const relation=pick(relationships);
  const intro=number===1?"Le Queen entrano nel Werk Room consapevoli che ogni dettaglio può fare la differenza. Le prime alleanze iniziano a prendere forma.":"Dopo gli ultimi verdetti, le Queen tornano in Werk Room con nuove tensioni e una sola certezza: nessuna può permettersi di abbassare la guardia.";
  const castLine=names.length>=2?names.join(", ")+" attirano subito l'attenzione con strategie e personalità molto diverse.":"Le concorrenti cercano di capire come affrontare la nuova prova.";
  return intro+" "+castLine+" La main challenge di questa settimana è "+challenge+". "+(relation?relationshipStory(relation):"Nel backstage si intrecciano nuove alleanze e vecchie rivalità.")+" In passerella, ogni Queen dovrà dimostrare di meritare il proprio posto nella competizione.";
 }
 function generateEpisode(number:number,active:string[]):SimEpisode{
  const live=active.map(id=>queenMap.get(id)).filter((q):q is Queen=>Boolean(q));
  const ranked=shuffle(live).map(q=>({q,score:Math.random()})).sort((a,b)=>b.score-a.score);
  const upsetPool=ranked.slice(0,Math.max(1,Math.ceil(ranked.length/3)));
  const challengeWinner=(config.challengeRiggory?pick(upsetPool)?.q.id:ranked[0]?.q.id)??active[0];
  const nonWinner=ranked.filter(item=>item.q.id!==challengeWinner);
  const highPool=nonWinner.slice(0,Math.max(2,Math.min(nonWinner.length,Math.ceil(nonWinner.length/3))));
  const secondHighId=pick(highPool.filter(item=>item.q.id!==highId))?.q.id??highId;
  const bottom=nonWinner.slice(-3).map(item=>item.q.id);
  const placements:Record<string,Placement>={},episodeComments:Record<string,string>={};
  const highId=nonWinner.length>3?nonWinner[0]?.q.id:null;
  const lowId=bottom[0]??null;
  const bottomTwoIds=bottom.slice(1);
  for(const q of live){
   placements[q.id]=q.id===challengeWinner?"WIN":(q.id===highId||q.id===secondHighId)?"HIGH":q.id===lowId?"LOW":bottomTwoIds.includes(q.id)?"BTM2":"SAFE";
   episodeComments[q.id]=pick(comments)??comments[0];
  }
  const mini=config.miniMode==="NONE"||(config.miniMode==="RANDOM"&&Math.random()<0.5)?null:pick(MINI)??null;
  const miniChallengeWinnerId=mini?(pick(live)?.id??null):null;
  const rewards=["Un vantaggio nella scelta dell'ordine della prossima challenge.","Un premio in denaro e una fornitura di prodotti beauty.","Un invito esclusivo a una masterclass drag.","La possibilità di assegnare i ruoli nella prossima prova.","Un vantaggio strategico da utilizzare nell'episodio successivo."];
  const outcome=number===1&&config.premiereFormat==="NO_ELIMINATION"?"NO_ELIMINATION":config.doubleShantay&&Math.random()<0.04?"DOUBLE_SHANTAY":config.doubleSashay&&Math.random()<0.025?"DOUBLE_SASHAY":"ELIMINATION";
  const challenge=number===1&&config.premiereFormat==="RUMIX"?"Talent show":pick(CHALLENGES)??CHALLENGES[0];
  const immunityId=config.immunity?(pick(live)?.id??null):null;
  return{number,title:episodeTitle(challenge,number),challenge,miniChallenge:mini,miniChallengeWinnerId,miniReward:mini?pick(rewards)??rewards[0]:null,narrative:buildEpisodeNarrative(number,challenge,active),judgeFormat:config.judgeFormat,eliminatedId:null,placements,comments:episodeComments,challengeWinnerId:challengeWinner??active[0],bottomIds:bottom,savedQueenId:null,songId:null,song:null,lipsyncWinnerId:null,immuneId:immunityId,goldenBeaverSaveId:null,outcome,eliminatedIds:[],untucked:Boolean(config.untucked),completed:false};
 }
 function updateRelationshipEvents(ep:SimEpisode,eliminated:string[]){return relationships.map(rel=>{const bothBottom=ep.bottomIds.includes(rel.a)&&ep.bottomIds.includes(rel.b);const winnerInPair=ep.challengeWinnerId===rel.a||ep.challengeWinnerId===rel.b;const eliminationInPair=eliminated.includes(rel.a)||eliminated.includes(rel.b);const delta=bothBottom?-12:winnerInPair?8:eliminationInPair?5:0;return{...rel,strength:Math.max(0,Math.min(100,rel.strength+delta)),history:delta?[...rel.history,"Episodio "+ep.number+": "+(bothBottom?"conflitto":winnerInPair?"successo condiviso":"eliminazione")]:rel.history};});}
 async function persistActive(nextEpisodes:SimEpisode[],nextActive:string[],nextEliminated:string[],nextRelationships:Relationship[]){
  if(!sessionId)return;
  const state={config,cast:currentCast,episodes:nextEpisodes,activeIds:nextActive,eliminatedIds:nextEliminated,relationships:nextRelationships,episodeNumber,finalists};
  const {error}=await db.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:state,p_status:"ACTIVE",p_summary:null});
  if(error)setNotice("La stagione continua, ma il salvataggio temporaneo non è riuscito.");
 }
 async function beginSeason(){
  const chosen=castMode==="BY_SEASON"?seasonCast:castMode==="RANDOM"?castSlots.filter((queen):queen is Queen=>Boolean(queen)):currentCast;
  if(chosen.length!==desired){setNotice("Completa il cast: servono "+desired+" Queen.");return;}
  if(new Set(chosen.map(q=>q.id)).size!==chosen.length){setNotice("Il cast non può contenere Queen duplicate.");return;}
  if(config.chocolateBar&&config.chocolateMode==="MANUAL"&&!config.chocolateQueenId){setNotice("Scegli la Queen che riceverà la Chocolate Bar.");return;}
  setBusy(true);setNotice("");
  const chocolateQueenId=config.chocolateBar&&config.chocolateMode==="RANDOM"?(pick(chosen)?.id??""):config.chocolateQueenId;
  if(chocolateQueenId!==config.chocolateQueenId)setConfig(old=>({...old,chocolateQueenId}));
  if(config.chocolateBar&&config.chocolateMode==="MANUAL"&&!chosen.some(q=>q.id===chocolateQueenId)){setNotice("La Queen scelta per la Chocolate Bar deve appartenere al cast.");setBusy(false);return;}
  const configSnapshot={...config,chocolateQueenId,queenCount:desired,franchises:selectedFranchises,castMode,sourceSeasonId:castMode==="BY_SEASON"?seasonId:null};
  const shuffledCast=config.premiereFormat==="SPLIT_2"?shuffle(chosen):chosen;
  const groupOne=config.premiereFormat==="SPLIT_2"?shuffledCast.slice(0,Math.ceil(shuffledCast.length/2)):shuffledCast;
  const groupTwo=config.premiereFormat==="SPLIT_2"?shuffledCast.slice(Math.ceil(shuffledCast.length/2)):[];
  const initialActive=groupOne.map(q=>q.id);
  const state={stage:"EPISODES",cast:chosen,activeIds:initialActive,premiereGroupTwo:groupTwo.map(q=>q.id),premiereSurvivors:[],eliminatedIds:[],episodes:[],relationships,returningUsed:false};
  const {data,error}=await db.rpc("drag_race_create_session",{p_mode:"SEASON_SIMULATOR",p_config:configSnapshot,p_state:state});
  if(error){setNotice("Impossibile avviare la stagione: "+error.message);setBusy(false);return;}
  setCast(chosen);setActiveIds(initialActive);setPremiereGroupTwo(groupTwo.map(q=>q.id));setPremiereSurvivors([]);setEliminatedIds([]);setEpisodes([]);setEpisodeNumber(1);setSessionId(String(data));setUsedSongIds([]);setFinaleSong(null);setFinaleLipsyncStarted(false);setFinaleLipsyncReady(false);setWinnerId("");setRunnerUpId("");setThirdId("");setReturningUsed(false);setChocolateUsed(false);setFameScores({});setStage("episodes");setCurrentEpisode(null);setBusy(false);
 }
 async function prepareEpisode(){
   if(!activeIds.length){setNotice("Non ci sono Queen in gara.");return;}
   setBusy(true);setNotice("");setEpisodeStep(0);setLipsyncStarted(false);setLipsyncReady(false);setBottomSaveMode("NONE");setEliminationChoiceMode("NONE");
   const episode=generateEpisode(episodeNumber,activeIds);
   try{
    const seasonIds=seasons.filter(season=>selectedFranchises.includes(season.franchise_code)).map(season=>season.id);
    const result=await fetchDynamicLipsyncs(db,{franchiseCodes:selectedFranchises,seasonIds,count:1,excludeSongIds:usedSongIds});
    const song=result.songs[0]??null;
    if(song){episode.song=song;episode.songId=song.id;setUsedSongIds(old=>[...old,song.id]);}
    else setNotice("Non è stato trovato un lipsync verificato per i filtri selezionati. Puoi riprovare a caricare il brano.");
   }catch(error){setNotice(error instanceof Error?error.message:"Recupero del lipsync non riuscito. Riprova.");}
   setCurrentEpisode(episode);setBusy(false);
  }
  async function retryEpisodeSong(){
   if(!currentEpisode)return;setBusy(true);setNotice("");
   try{const seasonIds=seasons.filter(season=>selectedFranchises.includes(season.franchise_code)).map(season=>season.id);const result=await fetchDynamicLipsyncs(db,{franchiseCodes:selectedFranchises,seasonIds,count:1,excludeSongIds:usedSongIds});const song=result.songs[0]??null;if(!song)throw new Error("Nessun brano verificato disponibile per i franchise selezionati.");setCurrentEpisode(old=>old?({...old,song,songId:song.id}):old);setUsedSongIds(old=>[...old,song.id]);setNotice("");}catch(error){setNotice(error instanceof Error?error.message:"Recupero del lipsync non riuscito.");}finally{setBusy(false);}
  }
  function advanceEpisodeStep(){if(!currentEpisode)return;if(sessionId)void db.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:{config,cast,episodes,activeIds,eliminatedIds,relationships,currentEpisode,episodeStep:Math.min(8,episodeStep+1)},p_status:"ACTIVE",p_summary:null});setEpisodeStep(step=>Math.min(8,step+1));}
  function startLipsync(){
   if(!currentEpisode?.song?.preview_url){setNotice("La preview del lipsync non è disponibile. Prova a caricare un altro brano.");return;}
   setLipsyncStarted(true);setLipsyncReady(false);const player=episodeAudioRef.current;
   if(player){player.currentTime=0;void player.play().catch(()=>{setNotice("La preview non è riproducibile su questo dispositivo.");setLipsyncReady(true);});}
   if(lipsyncTimerRef.current!==null)window.clearTimeout(lipsyncTimerRef.current);
   lipsyncTimerRef.current=window.setTimeout(()=>setLipsyncReady(true),2000);
  }
  function chooseEpisodeElimination(id:string){
   if(!currentEpisode||!lipsyncReady)return;
   const pair=currentEpisode.bottomIds.filter(item=>item!==currentEpisode.savedQueenId);
   if(!pair.includes(id))return;
   const winner=pair.find(item=>item!==id)??null;
   episodeAudioRef.current?.pause();if(lipsyncTimerRef.current!==null)window.clearTimeout(lipsyncTimerRef.current);
   setCurrentEpisode(old=>old?({...old,eliminatedId:id,lipsyncWinnerId:winner}):old);
   setEliminationChoiceMode("NONE");setEpisodeStep(8);
  }
async function completeEpisode(){
   if(!currentEpisode)return;
   let out=currentEpisode.outcome;let removed:string[]=[];
   const finalCount=Math.max(2,Math.min(4,Number(config.finalistCount)||3));
   const targetEpisodes=Math.max(4,Math.min(20,Number(config.episodeCount)||10));
   if(out==="ELIMINATION"&&activeIds.length<=finalCount)out="NO_ELIMINATION";
   if(out==="ELIMINATION"&&!currentEpisode.savedQueenId){setNotice("Scegli prima quale Queen salvare tra le tre a rischio.");return;}
   if(out==="ELIMINATION"&&!currentEpisode.eliminatedId){setNotice("Completa il lipsync e scegli la Queen eliminata.");return;}
   if(out==="DOUBLE_SHANTAY"&&!config.doubleShantay)out="ELIMINATION";
   if(out==="DOUBLE_SASHAY"&&!config.doubleSashay)out="ELIMINATION";
   if(out==="NO_ELIMINATION"||out==="DOUBLE_SHANTAY")removed=[];
   else if(out==="DOUBLE_SASHAY")removed=currentEpisode.bottomIds.filter(id=>id!==currentEpisode.savedQueenId);
   else if(out==="ELIMINATION"&&currentEpisode.eliminatedId)removed=[currentEpisode.eliminatedId];
   if(currentEpisode.savedQueenId)removed=removed.filter(id=>id!==currentEpisode.savedQueenId);
   if(config.goldenBeaver&&currentEpisode.goldenBeaverSaveId)removed=removed.filter(id=>id!==currentEpisode.goldenBeaverSaveId);
   if(currentEpisode.immuneId)removed=removed.filter(id=>id!==currentEpisode.immuneId);
   if(config.chocolateBar&&removed.includes(config.chocolateQueenId)&&!chocolateUsed){
    const result=config.chocolateMode==="RANDOM"?(Math.random()<0.18?"CHOCOLATE":"EMPTY"):"CHOCOLATE";
    if(result==="CHOCOLATE"){removed=removed.filter(id=>id!==config.chocolateQueenId);setNotice((queenMap.get(config.chocolateQueenId)?.name??"La Queen")+" ha trovato la Chocolate Bar e resta in gara.");}
    else setNotice("La Chocolate Bar è vuota: eliminazione confermata.");
    setChocolateUsed(true);
   }
   let nextActive=activeIds.filter(id=>!removed.includes(id));
   if(nextActive.length<finalCount){out="NO_ELIMINATION";removed=[];nextActive=activeIds;}
   const episode={...currentEpisode,placements:{...currentEpisode.placements,...Object.fromEntries(removed.map(id=>[id,"ELIM" as Placement]))},outcome:out,eliminatedIds:removed,completed:true};
   const nextEpisodes=[...episodes,episode];const nextEliminated=[...eliminatedIds,...removed];
   const splitTransition=config.premiereFormat==="SPLIT_2"&&episodeNumber===1;
   if(splitTransition){setPremiereSurvivors(nextActive);nextActive=premiereGroupTwo;}
   else if(config.premiereFormat==="SPLIT_2"&&episodeNumber===2){nextActive=[...premiereSurvivors,...nextActive];setPremiereGroupTwo([]);setPremiereSurvivors([]);}
   const nextRelationships=updateRelationshipEvents(episode,removed);
   const nextFame={...fameScores};if(config.fameGames)for(const [id,placement] of Object.entries(episode.placements)){const points=placement==="WIN"?3:placement==="HIGH"?2:placement==="SAFE"?1:placement==="BTM2"?-1:0;nextFame[id]=(nextFame[id]??0)+points;}
   setEpisodes(nextEpisodes);setEliminatedIds(nextEliminated);setActiveIds(nextActive);setRelationships(nextRelationships);setFameScores(nextFame);episodeAudioRef.current?.pause();if(lipsyncTimerRef.current!==null)window.clearTimeout(lipsyncTimerRef.current);setCurrentEpisode(null);setEpisodeStep(0);setLipsyncStarted(false);setLipsyncReady(false);setBottomSaveMode("NONE");setEliminationChoiceMode("NONE");
   await persistActive(nextEpisodes,nextActive,nextEliminated,nextRelationships);
   if(splitTransition){setEpisodeNumber(2);return;}
   if(episodeNumber>=targetEpisodes){
    const ranked=rankQueensForFinale(nextActive,nextEpisodes,config.finaleFormat);
    const chosenFinalists=(ranked.length?ranked:activeIds).slice(0,Math.max(2,Math.min(finalCount,ranked.length||activeIds.length)));
    setFinalists(chosenFinalists);setWinnerId("");setRunnerUpId("");setThirdId("");setFinaleSong(null);setFinaleLipsyncStarted(false);setFinaleLipsyncReady(false);setFinaleManualPick(false);setStage("finale");
    try{const seasonIds=seasons.filter(season=>selectedFranchises.includes(season.franchise_code)).map(season=>season.id);const result=await fetchDynamicLipsyncs(db,{franchiseCodes:selectedFranchises,seasonIds,count:1,excludeSongIds:usedSongIds});const song=result.songs[0]??null;if(song){setFinaleSong(song);setUsedSongIds(old=>[...old,song.id]);}else setNotice("Non è stato trovato un brano verificato per il Lipsync for the Crown. Puoi riprovare.");}catch(error){setNotice(error instanceof Error?error.message:"Recupero del brano finale non riuscito. Puoi riprovare.");}
   }else{setEpisodeNumber(n=>n+1);}
  }
function createTrackRecord(){
   const base={episodes:episodes.map(ep=>({number:ep.number,title:ep.title,counts_for_ppe:true,mini_challenge:ep.miniChallenge,maxi_challenge:ep.challenge,lip_sync_song:ep.song?.song_title??null})),queens:cast.map(q=>({id:q.id,name:q.name,image_url:q.image_url,winner:q.id===winnerId,results:episodes.map(ep=>({episode:ep.number,placement:ep.placements[q.id]??(ep.eliminatedIds.includes(q.id)?"ELIM":null)})),ppe_episode_numbers:episodes.map(ep=>ep.number)}))};
   const scored=sortTrackRecordQueens(base,scoringRules);
   const eliminationEpisode=(id:string)=>{const index=episodes.findIndex(ep=>ep.eliminatedIds.includes(id));return index<0?Number.MAX_SAFE_INTEGER:index;};
   return scored.sort((a,b)=>{
    const aid=a.id??"",bid=b.id??"";
    const priority=(id:string)=>id===winnerId?0:id===runnerUpId?1:id===thirdId?2:eliminatedIds.includes(id)?4:3;
    const diff=priority(aid)-priority(bid);if(diff)return diff;
    if(priority(aid)===4)return eliminationEpisode(bid)-eliminationEpisode(aid);
    return (b.ppe??0)-(a.ppe??0);
   }).map(q=>{const id=q.id??"";return{...q,id,final_placement:id===winnerId?"WINNER":id===runnerUpId?"RUNNER_UP":id===thirdId?"THIRD":eliminatedIds.includes(id)?"ELIMINATED":"FINALIST"};});
  }
  async function exportTrackRecord(format:"png"|"jpg"){const node=trackRecordExportRef.current;if(!node||exportBusy)return;setExportBusy(true);setNotice("");try{const dataUrl=format==="png"?await toPng(node,{cacheBust:true,pixelRatio:2}):await toJpeg(node,{cacheBust:true,pixelRatio:2,quality:.94});const anchor=document.createElement("a");anchor.href=dataUrl;anchor.download=(title.trim()||"drag-race-track-record").replace(/[^a-z0-9]+/gi,"-").toLowerCase()+"."+format;anchor.click();}catch(error){setNotice("Esportazione non riuscita: "+(error instanceof Error?error.message:"errore sconosciuto"));}finally{setExportBusy(false);}}
 async function saveTrackRecordAsRenq(){if(renqSaving)return;setRenqSaving(true);setNotice("");try{const rows=createTrackRecord();const items=rows.map((queen,index)=>({id:queen.id||("custom-track-"+index),title:queen.name,subtitle:[(index+1)+"° posto",queen.final_placement,typeof queen.ppe==="number"&&Number.isFinite(queen.ppe)?"PPE "+queen.ppe.toFixed(2):"PPE n/d",...queen.results.map(result=>"E"+result.episode+": "+(result.placement??"—"))].join(" · "),imageUrl:queen.image_url?.startsWith("https://")?queen.image_url:undefined,source:"manual",payload:{provider:"drag-race-track-record"}}));const winner=rows.find(queen=>queen.id===winnerId);const coverImage=winner?.image_url?.startsWith("https://")?winner.image_url:null;const response=await fetch("/api/rankings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:((title.trim()||"Drag Race Season")+" · Track Record").slice(0,80),mode:"renq",category:"custom",contentType:"Custom",coverImageUrl:coverImage,defaultCoverImageUrl:coverImage,coverTitle:title.trim()||"Drag Race Season",participation:"solo",collaborators:2,sessionDurationMinutes:60,visibility:"reveal",access:"public",allowTies:false,duration:60,battleDepth:"standard",items})});const result=await response.json();if(!response.ok)throw new Error(result.error??"Creazione del Renq non riuscita.");setRenqUrl("/renq/"+(result.slug??result.id));}catch(error){setNotice(error instanceof Error?error.message:"Creazione del Renq non riuscita.");}finally{setRenqSaving(false);}}
 function computeStatistics(trackRecord:ReturnType<typeof createTrackRecord>){
  return cast.map(q=>{const results=episodes.map(ep=>ep.placements[q.id]).filter(Boolean);const track=trackRecord.find(row=>row.id===q.id);return{queenId:q.id,queenName:q.name,challengeWins:episodes.filter(ep=>ep.challengeWinnerId===q.id).length,lipsyncWins:episodes.filter(ep=>ep.lipsyncWinnerId===q.id).length,bottom2:episodes.filter(ep=>ep.bottomIds.includes(q.id)).length,eliminations:episodes.filter(ep=>ep.eliminatedIds.includes(q.id)).length,placements:results,ppe:track?.ppe??null,calculatedRank:track?.calculated_rank??null};});
 }
 async function saveSeason(){
  if(!sessionId||!winnerId||!finaleLipsyncReady){setNotice("Completa il Lipsync for the Crown e scegli la vincitrice prima di salvare.");return;}
  setBusy(true);setNotice("");
  const trackRecord=createTrackRecord();
  const record={config,franchiseCodes:selectedFranchises,cast,episodes,finale:{finalists,winnerId,runnerUpId,thirdId,format:config.finaleFormat,song:finaleSong},relationships,trackRecord,placementColors:Object.fromEntries(scoringRules.map(rule=>[rule.placement_key,rule.color])),fameGames:config.fameGames?fameScores:null,createdAt:new Date().toISOString()};
  const stats={winnerId,runnerUpId,thirdId,episodes:episodes.length,queenCount:cast.length,queenStatistics:computeStatistics(trackRecord),fameGamesWinner:config.fameGames?Object.entries(fameScores).sort((a,b)=>b[1]-a[1])[0]?.[0]??null:null};
  const seasonTitle=title.trim()||("Drag Race · "+cast.length+" Queen · "+new Date().toLocaleDateString("it-IT"));
  const summary={completed:1,wins:1,losses:0,percentage:100,winnerId,runnerUpId,thirdId,finaleSongId:finaleSong?.id??null,episodes:episodes.length,queenCount:cast.length};
  const state={stage:"COMPLETED",winnerId,runnerUpId,thirdId,episodes:episodes.length,queenCount:cast.length};
  const {data:savedSeasonId,error}=await db.rpc("drag_race_save_season",{p_session_id:sessionId,p_title:seasonTitle,p_season_data:record,p_statistics:stats,p_state:state,p_summary:summary});
  if(error||!savedSeasonId){setNotice("Salvataggio non riuscito: "+(error?.message??"Risposta non valida dal server."));setBusy(false);return;}
  setSavedId(savedSeasonId);setBusy(false);setStage("saved");
 }
 async function abandonSeason(){
   if(!sessionId)return;
   const state={stage:"ABANDONED",episodes,activeIds,eliminatedIds};
   const {error}=await db.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:state,p_status:"ABANDONED",p_summary:{abandoned:true,episodes:episodes.length}});
   if(error){setNotice("Non è stato possibile abbandonare la stagione: "+error.message);return;}
   episodeAudioRef.current?.pause();finaleAudioRef.current?.pause();setShowAbandonConfirm(false);setStage("setup");setSessionId(null);setCurrentEpisode(null);setNotice("Stagione abbandonata. Nessun risultato è stato salvato.");
  }
  async function retryFinaleSong(){
   setBusy(true);setNotice("");
   try{const seasonIds=seasons.filter(season=>selectedFranchises.includes(season.franchise_code)).map(season=>season.id);const result=await fetchDynamicLipsyncs(db,{franchiseCodes:selectedFranchises,seasonIds,count:1,excludeSongIds:usedSongIds});const song=result.songs[0]??null;if(!song)throw new Error("Nessun brano verificato disponibile.");setFinaleSong(song);setUsedSongIds(old=>[...old,song.id]);}catch(error){setNotice(error instanceof Error?error.message:"Recupero del brano finale non riuscito.");}finally{setBusy(false);}
  }
  function startFinale(){
   if(!finaleSong?.preview_url){setNotice("Carica prima un brano verificato per il Lipsync for the Crown.");return;}
   setFinaleLipsyncStarted(true);setFinaleLipsyncReady(false);const player=finaleAudioRef.current;
   if(player){player.currentTime=0;void player.play().catch(()=>{setNotice("La preview finale non è riproducibile su questo dispositivo.");setFinaleLipsyncReady(true);});}
   if(finaleTimerRef.current!==null)window.clearTimeout(finaleTimerRef.current);
   finaleTimerRef.current=window.setTimeout(()=>setFinaleLipsyncReady(true),2000);
  }
  function chooseFinaleWinner(id:string){
   if(!finaleLipsyncReady||!finalists.includes(id))return;
   const rest=rankQueensForFinale(finalists.filter(item=>item!==id),episodes,config.finaleFormat);
   finaleAudioRef.current?.pause();if(finaleTimerRef.current!==null)window.clearTimeout(finaleTimerRef.current);setWinnerId(id);setRunnerUpId(rest[0]??"");setThirdId(rest[1]??"");setFinaleManualPick(false);
  }
  function renderQueen(q:Queen){return <div className="ss-queen-mini" key={q.id} role="group" aria-label={q.name}>{q.image_url?<span className="ss-queen-mini-frame">{q.custom?<img src={q.image_url} alt=""/>:<QueenCatalogImage id={q.id} name={q.name} src={q.image_url} className="ss-queen-mini-image"/>}</span>:<span>{q.name.slice(0,1)}</span>}<strong>{q.name}</strong>{q.custom&&<small>Custom</small>}</div>;}
 const finaleSongDetails=finaleSong;
  if(stage==="saved"){const trackRecord=createTrackRecord();return <main className="ss-page drag-race-pop-season-sim"><section className="ss-finish-card"><Crown size={38}/><span>STAGIONE SALVATA</span><h1>Herstory <em>made.</em></h1><p>La stagione è stata salvata nell&apos;archivio personale. Puoi creare un Renq con la classifica completa oppure esportare la Track Record.</p>{savedId&&<Link href={"/drag-race/season-simulator/saved/"+savedId}>Apri stagione salvata <ArrowRight size={16}/></Link>}{renqUrl?<Link className="ss-primary" href={renqUrl}>Apri il Renq creato <ArrowRight size={16}/></Link>:<button className="ss-primary" type="button" disabled={renqSaving} onClick={()=>void saveTrackRecordAsRenq()}>{renqSaving?<LoaderCircle size={15}/>:<Save size={15}/>} Salva Track Record come Renq</button>}<div className="ss-track-record-export-actions"><button type="button" disabled={exportBusy} onClick={()=>void exportTrackRecord("png")}>Esporta PNG</button><button type="button" disabled={exportBusy} onClick={()=>void exportTrackRecord("jpg")}>Esporta JPG</button></div><div className="ss-track-record-export-scroll"><div className="ss-track-record-export" ref={trackRecordExportRef}><header><span>RENQD × DRAG RACE</span><h2>{title.trim()||"Track Record"}</h2><p>{episodes.length} episodi · {cast.length} Queen</p></header><table><thead><tr><th>#</th><th>Queen</th><th>PPE</th>{episodes.map(ep=><th key={ep.number}>E{ep.number}</th>)}<th>Finale</th></tr></thead><tbody>{trackRecord.map((queen,index)=><tr key={queen.id}><td>{index+1}</td><td><span className="ss-track-record-queen"><img crossOrigin="anonymous" src={queen.image_url??("/api/drag-race/queen-image?id="+encodeURIComponent(queen.id))} alt={queen.name}/><strong>{queen.name}</strong></span></td><td>{queen.ppe===null?"—":Number(queen.ppe).toFixed(2)}</td>{episodes.map(ep=>{const placement=queen.results.find(result=>result.episode===ep.number)?.placement??"—";const color=scoringRules.find(rule=>rule.placement_key===placement)?.color;return <td key={ep.number} style={color?{backgroundColor:color,color:"#2d2035",fontWeight:900}:undefined}>{placement}</td>;})}<td style={{backgroundColor:queen.final_placement==="WINNER"?"#f4d477":queen.final_placement==="RUNNER_UP"?"#d9dce6":queen.final_placement==="THIRD"?"#d9a77f":queen.final_placement==="ELIMINATED"?"#f1e7ed":"#e9d8f0",fontWeight:950}}>{queen.final_placement}</td></tr>)}</tbody></table><footer>Per custodire la herstory.</footer></div></div><button className="ss-secondary" type="button" onClick={()=>window.location.reload()}>Nuova stagione</button></section>{showAbandonConfirm&&<div className="ss-modal-backdrop"><section className="ss-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="ss-abandon-title"><h2 id="ss-abandon-title">Abbandonare la stagione?</h2><p>La stagione verrà chiusa senza essere salvata nell&apos;archivio. I risultati e la Track Record non saranno creati.</p><div><button type="button" className="ss-secondary" onClick={()=>setShowAbandonConfirm(false)}>Continua la stagione</button><button type="button" className="ss-danger" onClick={()=>void abandonSeason()}>Abbandona senza salvare</button></div></section></div>}
   {notice&&<p className="ss-notice" role="status">{notice}</p>}</main>;}
 return <main className="ss-page drag-race-pop-season-sim">
  <Link className="drag-back" href="/drag-race"><ArrowLeft size={16}/> Drag Race</Link>
  <header className="ss-heading"><span>RENQD × DRAG RACE · SEASON SIMULATOR</span><h1>Make <em>herstory.</em></h1><p>Crea il cast, costruisci le relazioni e guida ogni episodio fino alla corona.</p></header>
  {savedSeasons.length>0&&stage==="setup"&&<section className="ss-saved-strip"><div><strong>Le tue stagioni</strong><small>Archivio personale · sola lettura</small></div><Link href="/drag-race/season-simulator/saved">Vedi archivio <ArrowRight size={15}/></Link></section>}
  {stage==="setup"&&<section className="ss-panel">
   <div className="ss-step-label">01 · CONFIGURAZIONE</div><h2>Imposta la tua stagione</h2>
   <div className="ss-grid">
    <label>Numero Queen<select value={config.queenCount} onChange={e=>setSetting("queenCount",e.target.value)}><option value="8">8 Queen</option><option value="10">10 Queen</option><option value="12">12 Queen</option><option value="14">14 Queen</option><option value="16">16 Queen</option><option value="CUSTOM">Personalizzato</option></select></label>
    {config.queenCount==="CUSTOM"&&<label>Numero personalizzato<input type="number" min="4" max="32" value={config.customCount} onChange={e=>setSetting("customCount",e.target.value)}/></label>}
    <label>Premiere format<select value={config.premiereFormat} onChange={e=>setSetting("premiereFormat",e.target.value)}><option value="STANDARD">Premiere standard</option><option value="SPLIT_2">Split premiere · 2 gruppi</option><option value="NO_ELIMINATION">Premiere senza eliminazione</option><option value="RUMIX">Premiere talent show</option></select></label>
    <label>Returning format<select value={config.returningFormat} onChange={e=>setSetting("returningFormat",e.target.value)}><option value="NONE">Nessun ritorno</option><option value="RETURNING">Una Queen ritorna</option><option value="LALAPARUZA">Lalaparuza di ritorno</option><option value="FAME_GAMES">Fame Games</option></select></label>
    <label>Season format<select value={config.seasonFormat} onChange={e=>setSetting("seasonFormat",e.target.value)}><option value="STANDARD">Regular season</option><option value="ALL_STARS">All Stars</option><option value="VS_THE_WORLD">Vs the World</option><option value="TOURNAMENT">Tournament</option><option value="CUSTOM">Custom format</option></select></label>
    <label>Finale format<select value={config.finaleFormat} onChange={e=>setSetting("finaleFormat",e.target.value)}><option value="TOP2">Top 2 · Lipsync for the crown</option><option value="TOP3">Top 3</option><option value="TOP4">Top 4</option><option value="POINTS">Finale a punti</option><option value="LIPSYNC">Lipsync finale</option></select></label>
    <label>Numero episodi<input type="number" min="4" max="20" value={config.episodeCount} onChange={e=>setSetting("episodeCount",e.target.value)}/></label>
    <label>Finalisti<input type="number" min="2" max="4" value={config.finalistCount} onChange={e=>setSetting("finalistCount",e.target.value)}/></label>
    <label>Mini challenge<select value={config.miniMode} onChange={e=>setSetting("miniMode",e.target.value)}><option value="EVERY_EPISODE">Ogni episodio</option><option value="RANDOM">Casuale</option><option value="NONE">Nessuna</option></select></label>
    <label>Formato giudizio<select value={config.judgeFormat} onChange={e=>setSetting("judgeFormat",e.target.value)}><option value="STANDARD">Giudizio standard</option><option value="CRITIQUES">Critiche individuali</option><option value="POSITIVITY">Positivo</option><option value="HARSH">Severo</option></select></label>
   </div>
   <h3>Twist e regole speciali</h3>
   <div className="ss-toggle-grid">
    {([["doubleShantay","Double Shantay"],["doubleSashay","Double Sashay"],["challengeRiggory","Challenge Riggory"],["lipsyncRiggory","Lipsync Riggory"],["immunity","Immunity"],["goldenBeaver","Golden Beaver"],["fameGames","Fame Games"],["chocolateBar","Chocolate Bar"],["untucked","Untucked"]] as const).map(([key,label])=><label key={key}><input type="checkbox" checked={Boolean(config[key])} onChange={e=>setSetting(key,e.target.checked)}/>{label}</label>)}
   </div>
   {config.chocolateBar&&<div className="ss-grid"><label>Chocolate Bar<select value={config.chocolateMode} onChange={e=>setSetting("chocolateMode",e.target.value)}><option value="RANDOM">Assegnazione casuale</option><option value="MANUAL">Scelgo la Queen</option></select></label></div>}
   <button className="ss-primary" onClick={()=>setStage("cast")}>Continua al cast <ArrowRight size={16}/></button>
  </section>}
  {stage==="cast"&&<section className="ss-panel">
   <div className="ss-step-label">02 · CAST</div><h2>Chi entra nel Werk Room?</h2>
   <div className="ss-mode-tabs">{(["RANDOM","CUSTOM","BY_SEASON"] as const).map(mode=><button key={mode} className={castMode===mode?"is-active":""} onClick={()=>{setCastMode(mode);setCast([]);setCastSlots([]);setEditingCastSlot(null);setSelectedIds([]);}}>{mode==="RANDOM"?"Random":mode==="CUSTOM"?"Custom":"Da una stagione"}</button>)}</div>
   {castMode==="RANDOM"&&<><p>Estrazione da tutti i franchise selezionati, senza Queen duplicate.</p><FranchisePicker franchises={franchises} selected={selectedFranchises} onChange={setSelectedFranchises} mode="multiple"/><button className="ss-secondary" onClick={randomCast}><Shuffle size={15}/> Estrai {desired} Queen</button></>}
   {castMode==="CUSTOM"&&<><p>Seleziona Queen dal catalogo e aggiungi eventuali Queen custom. Il cast sarà bloccato quando inizierà la stagione.</p><input className="ss-search" value={queenSearch} onChange={e=>setQueenSearch(e.target.value)} placeholder="Cerca Queen o alias…"/><div className="ss-suggestions">{suggestions.map(q=><button key={q.id} onClick={()=>toggleQueen(q.id)}><QueenCatalogImage id={q.id} name={q.name} src={q.image_url} className="ss-queen-suggestion-image"/><span>{selectedIds.includes(q.id)?"✓ ":"＋ "}{q.name}</span></button>)}</div><div className="ss-custom-form"><input value={customName} onChange={e=>setCustomName(e.target.value)} placeholder="Nome Queen custom"/><input value={customImageUrl} onChange={e=>setCustomImageUrl(e.target.value)} placeholder="URL immagine (facoltativo)"/><label className="ss-upload"><Upload size={15}/> Carica immagine<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>void addCustomQueen(e.target.files?.[0])}/></label><button disabled={uploading} onClick={()=>void addCustomQueen()}>{uploading?<LoaderCircle size={15}/>:<Plus size={15}/>} Aggiungi Queen</button></div><p>{selectedIds.length}/{desired} selezionate</p></>}
   {castMode==="BY_SEASON"&&<><div className="ss-season-franchise"><FranchisePicker franchises={franchises} selected={selectedFranchises.slice(0,1)} onChange={next=>{setSelectedFranchises(next);setSeasonId("");}} mode="single"/></div><div className="ss-grid"><label>Stagione<select value={seasonId} onChange={e=>setSeasonId(e.target.value)}><option value="">Seleziona stagione</option>{seasons.filter(s=>s.franchise_code===selectedFranchises[0]).map(s=><option key={s.id} value={s.id}>{s.name} · {s.year??"Anno n/d"}</option>)}</select></label></div><p>Il cast importato da una stagione ufficiale non può essere modificato.</p></>}
   <div className="ss-cast-preview">{castMode==="RANDOM"?(castSlots.length?Array.from({length:desired},(_,slot)=>{const queen=castSlots[slot]??null;return queen?<div className="ss-queen-slot" key={"slot-"+slot} style={{position:"relative"}}>{renderQueen(queen)}<button type="button" aria-label={"Rimuovi "+queen.name} title={"Rimuovi "+queen.name} onClick={()=>removeCastQueen(slot)} style={{position:"absolute",top:5,right:5,width:28,height:28,borderRadius:"50%",border:"1px solid #e8dce6",background:"#fff",display:"grid",placeItems:"center",cursor:"pointer",zIndex:2}}><span aria-hidden="true">×</span></button></div>:<button type="button" key={"slot-"+slot} className="ss-queen-mini ss-queen-empty-slot" onClick={()=>{setEditingCastSlot(slot);setQueenSearch("");}} style={{minHeight:145,border:"1px dashed #d7c6d6",borderRadius:16,background:"#fffafd",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:8,cursor:"pointer"}}><span style={{fontSize:30,lineHeight:1}}>＋</span><strong>Inserisci una Queen</strong></button>; }):null): (castMode==="BY_SEASON"?seasonCast:[...queens.filter(q=>selectedIds.includes(q.id)),...customQueens.filter(q=>selectedIds.includes(q.id))]).map(renderQueen)}</div>
   {castMode==="RANDOM"&&editingCastSlot!==null&&<div className="ss-custom-form" style={{marginTop:16,padding:16,borderRadius:16,background:"#fffafd",border:"1px solid #eaddea"}}><strong>Completa lo slot {editingCastSlot+1}</strong><input className="ss-search" value={queenSearch} onChange={event=>setQueenSearch(event.target.value)} placeholder="Cerca una Queen o un alias…"/><div className="ss-suggestions">{(queenSearch.trim()?pool.filter(q=>!castSlots.some(item=>item?.id===q.id)&&(q.name.toLowerCase().includes(queenSearch.toLowerCase())||(q.aliases??[]).some(alias=>alias.toLowerCase().includes(queenSearch.toLowerCase())))).slice(0,10):[]).map(q=><button type="button" key={q.id} onClick={()=>addQueenToCastSlot(editingCastSlot,q.id)}><QueenCatalogImage id={q.id} name={q.name} src={q.image_url} className="ss-queen-suggestion-image"/><span>{q.name}</span></button>)}</div><div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:10}}><button type="button" className="ss-secondary" onClick={()=>addRandomQueenToSlot(editingCastSlot)}><RefreshCw size={14}/> Sostituzione casuale</button><button type="button" className="ss-secondary" onClick={()=>{setEditingCastSlot(null);setQueenSearch("");}}>Annulla</button></div></div>}
    {config.chocolateBar&&config.chocolateMode==="MANUAL"&&<label className="ss-full">Queen con Chocolate Bar<select value={config.chocolateQueenId} onChange={e=>setSetting("chocolateQueenId",e.target.value)}><option value="">Seleziona Queen del cast</option>{currentCast.map(q=><option key={q.id} value={q.id}>{q.name}</option>)}</select></label>}
   {castMode==="RANDOM"&&cast.length>0&&<p className="ss-readonly-note">Se vuoi cambiare una Queen, usa la × sulla sua card: lo slot resterà disponibile per una nuova scelta.</p>}
   <div className="ss-actions"><button className="ss-secondary" onClick={()=>setStage("setup")}>Indietro</button><button className="ss-primary" onClick={()=>{const chosen=castMode==="BY_SEASON"?seasonCast:castMode==="RANDOM"?castSlots.filter((queen):queen is Queen=>Boolean(queen)):[...queens.filter(q=>selectedIds.includes(q.id)),...customQueens.filter(q=>selectedIds.includes(q.id))];if(chosen.length!==desired){setNotice("Seleziona esattamente "+desired+" Queen.");return;}setCast(chosen);setRelationships(relationshipMode==="RANDOM"?buildRandomRelationships(chosen):[]);setRelationshipMode("RANDOM");setStage("relationships");setNotice("");}}>Continua <ArrowRight size={16}/></button></div>
  </section>}
  {stage==="relationships"&&<section className="ss-panel">
   <div className="ss-step-label">03 · RELAZIONI</div><h2>Le dinamiche tra Queen</h2><p>Le relazioni possono nascere casualmente o essere impostate manualmente. Si evolvono durante gli episodi in base a vittorie, conflitti e salvataggi.</p>
   <div className="ss-mode-tabs"><button className={relationshipMode==="RANDOM"?"is-active":""} onClick={()=>{setRelationshipMode("RANDOM");setRelationships(buildRandomRelationships(cast));}}>Casuali</button><button className={relationshipMode==="MANUAL"?"is-active":""} onClick={()=>setRelationshipMode("MANUAL")}>Manuali</button></div>
   {relationshipMode==="MANUAL"&&<div className="ss-grid"><label>Prima Queen<select value={pairA} onChange={e=>setPairA(e.target.value)}><option value="">Seleziona</option>{cast.map(q=><option key={q.id} value={q.id}>{q.name}</option>)}</select></label><label>Seconda Queen<select value={pairB} onChange={e=>setPairB(e.target.value)}><option value="">Seleziona</option>{cast.filter(q=>q.id!==pairA).map(q=><option key={q.id} value={q.id}>{q.name}</option>)}</select></label><label>Relazione<select value={pairType} onChange={e=>setPairType(e.target.value)}>{RELATIONS.map(r=><option key={r}>{r}</option>)}</select></label><label>Intensità · {pairStrength}<input type="range" min="0" max="100" step="1" value={pairStrength} onChange={e=>setPairStrength(Number(e.target.value))}/></label><button className="ss-secondary" onClick={addRelationship}><Plus size={15}/> Aggiungi relazione</button></div>}
   <div className="ss-relationship-list">{relationships.map(r=><div key={r.id}><strong>{queenMap.get(r.a)?.name} ↔ {queenMap.get(r.b)?.name}</strong><span>{r.type}</span><small>Intensità {r.strength}</small><button aria-label="Rimuovi relazione" onClick={()=>setRelationships(old=>old.filter(x=>x.id!==r.id))}><Trash2 size={14}/></button></div>)}</div>
   <div className="ss-actions"><button className="ss-secondary" onClick={()=>setStage("cast")}>Indietro</button><button className="ss-primary" disabled={busy} onClick={()=>void beginSeason()}>{busy?<LoaderCircle size={16}/>:<Crown size={16}/>} Avvia la stagione</button></div>
  </section>}
  {stage==="episodes"&&<section className="ss-panel ss-episode-panel">
    <div className="ss-step-label">04 · EPISODIO {episodeNumber}</div><h2>{currentEpisode?.title??"La gara continua"}</h2>
    <div className="ss-live-stats"><span>{activeIds.length} Queen in gara</span><span>{eliminatedIds.length} eliminate</span><span>{episodes.length} episodi completati</span></div>
    {!currentEpisode?<><p>Genera la prossima puntata: ogni parte dell&apos;episodio apparirà su questa schermata con una transizione animata.</p><button className="ss-primary" onClick={()=>void prepareEpisode()} disabled={busy}>{busy?<LoaderCircle size={15}/>:<Shuffle size={15}/>} Genera episodio {episodeNumber}</button></>:<>
     <nav className="ss-episode-progress" aria-label="Fasi dell&apos;episodio">{["Narrazione","Mini","Maxi","Relazioni","Judging","Top Queens","Bottom Three","Lipsync","Cerimonia"].map((label,index)=><span key={label} className={episodeStep===index?"is-active":episodeStep>index?"is-complete":""}>{index+1}. {label}</span>)}</nav>
     <section className="ss-episode-step" key={episodeStep}>
      {episodeStep===0&&<><div className="ss-step-label">01 · WHAT HAPPENED BEHIND THE SCENES?</div><h3>{currentEpisode.title}</h3><p className="ss-story-text">{currentEpisode.narrative}</p><div className="ss-story-list">{relationships.length?relationships.slice().sort((x,y)=>Math.abs(y.strength-x.strength)).slice(0,5).map(rel=><article key={rel.id}><p>{relationshipStory(rel)}</p></article>):<p>Nel Werk Room, le Queen si preparano alla nuova settimana.</p>}</div></>}{episodeStep===1&&<><div className="ss-step-label">02 · MINI CHALLENGE</div><h3>{currentEpisode.miniChallenge??"No mini challenge this week."}</h3>{currentEpisode.miniChallenge?<><p>Le Queen si sfidano in una prova rapida che mette in luce personalità, prontezza e ironia.</p>{currentEpisode.miniChallengeWinnerId&&<div className="ss-featured-queen"><QueenCatalogImage id={currentEpisode.miniChallengeWinnerId} name={queenMap.get(currentEpisode.miniChallengeWinnerId)?.name??"Queen"} src={queenMap.get(currentEpisode.miniChallengeWinnerId)?.image_url??null}/><strong>{queenMap.get(currentEpisode.miniChallengeWinnerId)?.name}</strong><span>MINI CHALLENGE WINNER</span></div>}<div className="ss-reward-card"><span>THE PRIZE</span><strong>{currentEpisode.miniReward??"Un vantaggio speciale per la prossima prova."}</strong><p>La vincitrice porta con sé il premio e un nuovo vantaggio strategico.</p></div></>:<p>Questa settimana non è prevista una mini challenge.</p>}</>}{episodeStep===2&&<><div className="ss-step-label">03 · MAIN CHALLENGE</div><h3>{currentEpisode.challenge}</h3><p>{challengeDescription(currentEpisode.challenge)}</p><p>Soltanto una Queen potrà conquistare la vittoria della settimana.</p></>}{episodeStep===3&&<><div className="ss-step-label">04 · WERK ROOM DYNAMICS</div><h3>Le relazioni si evolvono</h3><div className="ss-story-list">{relationships.slice().sort((x,y)=>Math.abs(y.strength-x.strength)).slice(0,5).map(rel=><article key={rel.id}><p>{relationshipStory(rel)}</p></article>)}</div></>}{episodeStep===4&&<><div className="ss-step-label">05 · JUDGING</div><h3>The judges are deliberating…</h3><p>Le Queen SAFE vengono annunciate per prime. Le posizioni migliori e le concorrenti a rischio restano segrete fino alla rivelazione.</p><div className="ss-judging ss-safe-reveal">{activeIds.filter(id=>currentEpisode.placements[id]==="SAFE").map(id=>{const q=queenMap.get(id);return q?<article key={id} className="ss-queen-reveal-card"><QueenCatalogImage id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>SAFE</span><p>{currentEpisode.comments[id]??"Una prova solida, senza rischi."}</p></article>:null;})}</div></>}{episodeStep===5&&<><div className="ss-step-label">06 · TOP QUEENS</div><h3>The top queens of the week.</h3><div className="ss-top-reveal">{activeIds.filter(id=>currentEpisode.placements[id]==="HIGH").slice(0,2).map(id=>{const q=queenMap.get(id);return q?<article key={id} className="ss-queen-reveal-card"><QueenCatalogImage id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>HIGH</span><p>{currentEpisode.comments[id]}</p></article>:null;})}<article className="ss-queen-reveal-card is-winner"><QueenCatalogImage id={currentEpisode.challengeWinnerId} name={queenMap.get(currentEpisode.challengeWinnerId)?.name??"Queen"} src={queenMap.get(currentEpisode.challengeWinnerId)?.image_url??null}/><strong>{queenMap.get(currentEpisode.challengeWinnerId)?.name}</strong><span>WINNER</span><p>{currentEpisode.comments[currentEpisode.challengeWinnerId]??"Una performance impeccabile e una vittoria meritata."}</p><h3>Condragulations!</h3></article></div></>}{episodeStep===6&&<><div className="ss-step-label">07 · BOTTOM THREE</div><h3>The queens in danger.</h3>{currentEpisode.outcome==="NO_ELIMINATION"?<p>Questa settimana non ci sarà alcuna eliminazione. Le Queen possono tirare un sospiro di sollievo.</p>:<><p>Tre Queen sono a rischio. Una viene salvata prima del Lipsync for Your Life.</p><div className="ss-bottom-three">{currentEpisode.bottomIds.map(id=>{const q=queenMap.get(id);return q?<article key={id} className={currentEpisode.savedQueenId===id?"is-saved":""}><QueenCatalogImage id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>{currentEpisode.placements[id]==="LOW"?"LOW":"BOTTOM TWO"}</span><p>{currentEpisode.comments[id]??"I giudici hanno alcune riserve sulla performance."}</p>{bottomSaveMode==="MANUAL"&&<button type="button" onClick={()=>{setCurrentEpisode(old=>old?({...old,savedQueenId:id}):old);setBottomSaveMode("NONE");}}>Salva questa Queen</button>}</article>:null;})}</div><div className="ss-choice-actions"><button type="button" className="ss-secondary" disabled={bottomSaveBusy} onClick={()=>{if(bottomSaveBusy)return;setBottomSaveBusy(true);setTimeout(()=>{const saved=pick(currentEpisode.bottomIds);setCurrentEpisode(old=>old?({...old,savedQueenId:saved??null}):old);setBottomSaveMode("NONE");setBottomSaveBusy(false);},2000);}}>Casuale</button><button type="button" className="ss-secondary" onClick={()=>setBottomSaveMode("MANUAL")}>Pick manuale</button></div>{currentEpisode.savedQueenId&&<p className="ss-lipsync-ready">{queenMap.get(currentEpisode.savedQueenId)?.name} è stata salvata. Le altre due Queen si preparano al lipsync.</p>}</>}</>}{episodeStep===7&&<><div className="ss-step-label">08 · LIPSYNC FOR YOUR LIFE</div>{currentEpisode.outcome==="NO_ELIMINATION"?<><h3>No one goes home.</h3><p>La competizione prosegue senza eliminazioni questa settimana.</p></>:<><h3>The time has come to lipsync.</h3>{currentEpisode.song?<div className="ss-song-card"><img src={currentEpisode.song.artwork_url??""} alt={currentEpisode.song.song_title}/><div><span>THE LIPSYNC SONG</span><strong>{currentEpisode.song.song_title}</strong><small>{currentEpisode.song.song_artist}</small>{currentEpisode.song.apple_music_url&&<a href={currentEpisode.song.apple_music_url} target="_blank" rel="noreferrer">Apri su Apple Music</a>}</div></div>:<div className="ss-song-card ss-song-missing"><Music2 size={28}/><div><strong>Brano non disponibile</strong><small>Riprova il recupero della canzone verificata.</small></div><button type="button" className="ss-secondary" disabled={busy} onClick={()=>void retryEpisodeSong()}>Riprova</button></div>}<audio ref={episodeAudioRef} className="ss-audio" preload="none" src={currentEpisode.song?.preview_url??undefined} onEnded={()=>{if(lipsyncTimerRef.current!==null)window.clearTimeout(lipsyncTimerRef.current);setLipsyncReady(true);}}/><div className={"ss-lipsync-performance"+(lipsyncStarted?" is-playing":"")}>{currentEpisode.bottomIds.filter(id=>id!==currentEpisode.savedQueenId).map(id=>{const q=queenMap.get(id);return q?<article key={id}><QueenCatalogImage id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong></article>:null;})}</div>{!lipsyncStarted?<button type="button" className="ss-primary" disabled={!currentEpisode.song||busy} onClick={startLipsync}>Avvia Lipsync</button>:!lipsyncReady?<p>Le Queen stanno performando. Puoi decidere dopo due secondi, senza attendere la fine della preview.</p><div className="ss-choice-actions"><button type="button" className="ss-secondary" disabled={!lipsyncReady} onClick={()=>chooseEpisodeElimination(pick(currentEpisode.bottomIds.filter(id=>id!==currentEpisode.savedQueenId))??"")}>Casuale</button><button type="button" className="ss-secondary" disabled={!lipsyncReady} onClick={()=>setEliminationChoiceMode("MANUAL")}>Pick manuale</button></div>{eliminationChoiceMode==="MANUAL"&&lipsyncReady&&<div className="ss-elimination-picks">{currentEpisode.bottomIds.filter(id=>id!==currentEpisode.savedQueenId).map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} onClick={()=>chooseEpisodeElimination(id)}><QueenCatalogImage id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong></button>:null;})}</div>}:<><p className="ss-lipsync-ready">The performance is over. Now, who stays?</p><div className="ss-choice-actions"><button type="button" className="ss-secondary" onClick={()=>chooseEpisodeElimination(pick(currentEpisode.bottomIds.filter(id=>id!==currentEpisode.savedQueenId))??"")}>Casuale</button><button type="button" className="ss-secondary" onClick={()=>setEliminationChoiceMode("MANUAL")}>Pick manuale</button></div>{eliminationChoiceMode==="MANUAL"&&<div className="ss-elimination-picks">{currentEpisode.bottomIds.filter(id=>id!==currentEpisode.savedQueenId).map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} onClick={()=>chooseEpisodeElimination(id)}><QueenCatalogImage id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><small>Sashay away</small></button>:null;})}</div>}</>}</>}
       </>}
       {episodeStep===8&&<><div className="ss-step-label">09 · SHANTAY / SASHAY</div><div className="ss-ceremony"><div className="ss-confetti" aria-hidden="true">{Array.from({length:18},(_,index)=><i key={index}/>)}</div><Crown size={34}/><h3>{currentEpisode.outcome==="DOUBLE_SHANTAY"?"Double Shantay!":currentEpisode.outcome==="DOUBLE_SASHAY"?"Double Sashay!":currentEpisode.outcome==="NO_ELIMINATION"?"No one goes home.":currentEpisode.lipsyncWinnerId?"Shantay, you stay.":"The decision is made."}</h3>{currentEpisode.outcome!=="NO_ELIMINATION"&&<div className="ss-ceremony-queens">{currentEpisode.lipsyncWinnerId&&<article className="is-shantay">{<QueenCatalogImage id={currentEpisode.lipsyncWinnerId} name={queenMap.get(currentEpisode.lipsyncWinnerId)?.name??"Queen"} src={queenMap.get(currentEpisode.lipsyncWinnerId)?.image_url??null}/>}<strong>{queenMap.get(currentEpisode.lipsyncWinnerId)?.name}</strong><span>SHANTAY, YOU STAY</span></article>}</div>{currentEpisode.eliminatedId&&<div className="ss-ceremony-eliminated"><QueenCatalogImage id={currentEpisode.eliminatedId} name={queenMap.get(currentEpisode.eliminatedId)?.name??"Queen"} src={queenMap.get(currentEpisode.eliminatedId)?.image_url??null}/><strong>{queenMap.get(currentEpisode.eliminatedId)?.name}</strong><span>SASHAY AWAY</span></div>}}<p>{currentEpisode.eliminatedId?((queenMap.get(currentEpisode.eliminatedId)?.name??"La Queen")+" lascia la competizione."):"Nessuna Queen viene eliminata in questo episodio."}</p></div></>}
     </section>
     <div className="ss-actions"><button className="ss-secondary" type="button" onClick={()=>{episodeAudioRef.current?.pause();if(lipsyncTimerRef.current!==null)window.clearTimeout(lipsyncTimerRef.current);if(episodeStep===7){setLipsyncStarted(false);setLipsyncReady(false);setEliminationChoiceMode("NONE");}if(episodeStep===0){setCurrentEpisode(null);}else{setEpisodeStep(step=>Math.max(0,step-1));}}}>{episodeStep===0?"Annulla episodio":"Indietro"}</button>{episodeStep<8?<button className="ss-primary" type="button" disabled={(episodeStep===6&&!currentEpisode.savedQueenId&&currentEpisode.outcome!=="NO_ELIMINATION")||(episodeStep===7&&currentEpisode.outcome!=="NO_ELIMINATION"&&!currentEpisode.eliminatedId)} onClick={advanceEpisodeStep}>Avanti <ArrowRight size={16}/></button>:<button className="ss-primary" type="button" onClick={()=>void completeEpisode()}><Check size={15}/> Conferma episodio</button>}</div>
    </>}
    {config.returningFormat!=="NONE"&&eliminatedIds.length>0&&!returningUsed&&episodes.length>=4&&<div className="ss-returning"><strong>Twist · Returning Queen</strong><p>Una Queen eliminata può rientrare nella competizione.</p><select id="ss-returning-select" defaultValue=""><option value="">Scegli Queen</option>{eliminatedIds.map(id=><option key={id} value={id}>{queenMap.get(id)?.name}</option>)}</select><button onClick={()=>{const el=document.getElementById("ss-returning-select") as HTMLSelectElement|null;const id=el?.value;if(!id)return;setActiveIds(old=>[...old,id]);setEliminatedIds(old=>old.filter(x=>x!==id));setReturningUsed(true);setNotice((queenMap.get(id)?.name??"La Queen")+" è tornata in gara.");}}>Fai rientrare</button></div>}
    <div className="ss-eliminated"><strong>Queen eliminate · dalla prima all&apos;ultima</strong>{eliminatedIds.map(id=><span key={id}>{queenMap.get(id)?.name}</span>)}</div>
    <div className="ss-actions"><button className="ss-danger ss-abandon-button" type="button" onClick={()=>setShowAbandonConfirm(true)}>Abbandona senza salvare</button></div>
   </section>}{stage==="finale"&&<section className="ss-panel ss-finale-panel">
    <div className="ss-step-label">05 · GRAN FINALE</div><h2>The Grand Finale</h2><p>Formato stagione: <strong>{({TOP2:"Top 2",TOP3:"Top 3",TOP4:"Top 4",POINTS:"Finale a punti",LIPSYNC:"Finale lipsync"} as Record<string,string>)[config.finaleFormat]??config.finaleFormat}</strong>.</p>
    <div className="ss-finalists">{finalists.map(id=>{const q=queenMap.get(id);return q?<article key={id} className="ss-finalist-card">{q.image_url?<img src={q.image_url} alt={q.name}/>:<span>{q.name.slice(0,1)}</span>}<strong>{q.name}</strong></article>:null;})}</div>
    {finaleSongDetails?<div className="ss-song-card ss-crown-song"><img src={finaleSongDetails.artwork_url??""} alt={finaleSongDetails.song_title}/><div><span>LIPSYNC FOR THE CROWN</span><strong>{finaleSongDetails.song_title}</strong><small>{finaleSongDetails.song_artist}</small>{finaleSongDetails.apple_music_url&&<a href={finaleSongDetails.apple_music_url} target="_blank" rel="noreferrer">Apri su Apple Music</a>}</div></div>:<div className="ss-song-card ss-song-missing"><Music2 size={28}/><div><strong>Brano finale non disponibile</strong><small>Carica un brano verificato dal catalogo Wikipedia / Apple Music.</small></div><button type="button" className="ss-secondary" disabled={busy} onClick={()=>void retryFinaleSong()}>Cerca brano</button></div>}
    <audio ref={finaleAudioRef} className="ss-audio" preload="none" src={finaleSongDetails?.preview_url??undefined} onEnded={()=>{if(finaleTimerRef.current!==null)window.clearTimeout(finaleTimerRef.current);setFinaleLipsyncReady(true);}}/>
    {!finaleLipsyncStarted?<button type="button" className="ss-primary" disabled={!finaleSongDetails?.preview_url||busy} onClick={startFinale}>Avvia Lipsync for the Crown</button>:!finaleLipsyncReady?<div className="ss-lipsync-performance is-playing">{finalists.map(id=>{const q=queenMap.get(id);return q?<article key={id}><QueenCatalogImage id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong></article>:null;})}<p>Le finaliste si stanno esibendo per la corona…</p><div className="ss-choice-actions"><button type="button" className="ss-secondary" disabled={!finaleLipsyncReady} onClick={()=>chooseFinaleWinner(pick(finalists)??"")}>Casuale</button><button type="button" className="ss-secondary" disabled={!finaleLipsyncReady} onClick={()=>setFinaleManualPick(true)}>Pick manuale</button></div>{finaleManualPick&&finaleLipsyncReady&&<div className="ss-elimination-picks">{finalists.map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} onClick={()=>chooseFinaleWinner(id)}><QueenCatalogImage id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong></button>:null;})}</div>}</div>:!winnerId?<><p className="ss-lipsync-ready">The final performance is over. Choose your winner.</p><div className="ss-choice-actions"><button type="button" className="ss-secondary" onClick={()=>chooseFinaleWinner(pick(finalists)??"")}>Casuale</button><button type="button" className="ss-secondary" onClick={()=>setFinaleManualPick(true)}>Pick manuale</button></div>{finaleManualPick&&<div className="ss-elimination-picks">{finalists.map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} onClick={()=>chooseFinaleWinner(id)}><QueenCatalogImage id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><small>Choose the crown</small></button>:null;})}</div>}</>:<div className="ss-crown-reveal"><div className="ss-confetti" aria-hidden="true">{Array.from({length:28},(_,index)=><i key={index}/>)}</div><Crown size={42}/><span>CONDRAGULATIONS!</span><h3>{queenMap.get(winnerId)?.name}</h3>{queenMap.get(winnerId)?.image_url&&<img src={queenMap.get(winnerId)?.image_url??""} alt={queenMap.get(winnerId)?.name??"Winner"}/>}<p>THE WINNER OF THIS SEASON IS…</p></div>}
    <label className="ss-full">Titolo stagione<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Es. RuPaul's Drag Race · Season 1"/></label>
    <div className="ss-actions"><button className="ss-secondary" onClick={()=>{finaleAudioRef.current?.pause();if(finaleTimerRef.current!==null)window.clearTimeout(finaleTimerRef.current);setStage("episodes");}}>Torna agli episodi</button><button className="ss-primary" disabled={!winnerId||!finaleLipsyncReady||busy} onClick={()=>void saveSeason()}>{busy?<LoaderCircle size={15}/>:<Save size={15}/>} Salva stagione</button></div>
    <p className="ss-readonly-note">Il salvataggio è manuale. Dopo il salvataggio la stagione sarà consultabile in sola lettura e non potrà essere ripresa.</p>
   </section>}{notice&&<p className="ss-notice" role="status">{notice}</p>}
 </main>;
}