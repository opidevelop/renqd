"use client";
import {useMemo,useRef,useState} from "react";
import {toJpeg,toPng} from "html-to-image";
import Link from "next/link";
import { FranchiseBanner } from "@/components/franchise-banner";
import {createClient} from "@/lib/supabase/client";
import {FranchisePicker} from "@/components/drag-race/franchise-picker";
import { CHALLENGE_DEFINITIONS, DEFAULT_QUEEN_SKILLS, MINI_CHALLENGES, chooseChallenge, getFinaleTarget, getGoldenBeaverEpisodeLimit, getImmunityEpisodeLimit, rankEpisodePerformances, rankLipsyncShowdown, assignRandomChocolateQueen, resolveQueenSkills, resolveRandomFinale, resolveRandomReturningFormat, resolveDoubleOutcome, scoreLipsyncPerformance, scoreAssassinBattle, scoreFameGamesRunway, shouldTriggerReturningFormat, validateSeasonConfig, type ChallengeKind, type FinaleFormat, type QueenSkills, type SeasonSimulatorConfig, SKILL_KEYS } from "@/lib/drag-race/season-simulator-engine";

import {sortTrackRecordQueens,type TrackRecordPlacementScore} from "@/lib/drag-race/track-record";
import {fetchDynamicLipsyncs,type DynamicLipsync} from "@/lib/drag-race/lipsync-source";
import {AlertTriangle,ArrowLeft,ArrowRight,Check,CheckCircle2,Crown,LoaderCircle,Music2,Plus,RefreshCw,Save,Shuffle,Trash2,Upload} from "lucide-react";

type Queen={id:string;name:string;aliases:string[];image_url:string|null;image_path?:string|null;franchiseCodes:string[];custom?:boolean;skills?:Partial<QueenSkills>;favoritism?:number;unfavoritism?:number;skillSource?:"catalog-custom"|"myrainboww"|"balanced-fallback"};
type QueenPhotoProps={id:string;name:string;src?:string|null;className?:string};
function QueenPhoto({id,name,src,className}:QueenPhotoProps){return <img className={className} src={src||("/api/drag-race/queen-image?id="+encodeURIComponent(id))} alt={name} loading="lazy" decoding="async" referrerPolicy="no-referrer"/>;}
type Franchise={code:string;name:string;region?:string;flag?:string;usage_count?:number};
type SeasonOption={id:string;franchise_code:string;season_number:number;year:number|null;name:string;cast_ids:string[]};
type Song=DynamicLipsync;
type Relationship={id:string;a:string;b:string;type:string;strength:number;history:string[]};
type Placement="WIN"|"HIGH"|"SAFE"|"LOW"|"BTM2"|"ELIM";
type SimEpisode={
 number:number;title:string;challenge:string;challengeKind?:ChallengeKind;miniChallenge:string|null;miniChallengeWinnerId:string|null;miniReward:string|null;narrative:string;judgeFormat:string;eliminatedId:string|null;
 placements:Record<string,Placement>;comments:Record<string,string>;challengeWinnerId:string;challengeWinnerIds?:string[];
 bottomIds:string[];savedQueenId:string|null;songId:string|null;song:Song|null;lipsyncWinnerId:string|null;lipsyncWinnerIds?:string[];immuneId:string|null;
 goldenBeaverSaveId:string|null;outcome:"ELIMINATION"|"DOUBLE_SHANTAY"|"DOUBLE_SASHAY"|"NO_ELIMINATION";
 eliminatedIds:string[];untucked:boolean;completed:boolean;challengeScores?:Record<string,number>;runwayScores?:Record<string,number>;lipsyncScores?:Record<string,number>;
 saveAvailable?:boolean;saveType?:"GOLDEN_BEAVER"|"IMMUNITY"|null;specialEvent?:string|null;returningQueenId?:string|null;starsAwarded?:string[];premiereGroup?:string|null;chocolateReveal?:"TICKET"|"NO_TICKET"|null;teamGroups?:string[][];assassinId?:string|null;assassinScore?:number;assassinChallengeScore?:number;assassinWon?:boolean;
};
type SimulatorFormConfig=SeasonSimulatorConfig&{queenCount:string;customCount:string;chocolateQueenId:string};
type SavedSummary={id:string;title:string;created_at:string;statistics:Record<string,unknown>};
type Props={userId:string;franchises:Franchise[];seasons:SeasonOption[];queens:Queen[];savedSeasons:SavedSummary[];scoringRules:TrackRecordPlacementScore[]};
const CHALLENGES=["Design challenge","Ball","Snatch Game","Acting challenge","Comedy challenge","Roast","Rusical","Girl groups","Improv","Branding challenge","Makeover","Sewing challenge","Advert challenge","Talent show","Interview"];
const MINI=["Reading challenge","Photo shoot","Mini ball","Dance challenge","Improv rapido","Quiz backstage","Runway sprint"];
const RELATIONS=["Amiche","Alleate","Rivali","Nemiche","Ex","Mentor e protetta","Crush","Familiari","In competizione"];
const shuffle=<T,>(items:T[])=>{const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};
const pick=<T,>(items:T[])=>items.length?items[Math.floor(Math.random()*items.length)]:undefined;
const comments=["Una performance precisa, carismatica e memorabile.","Il look racconta una storia, ma l'esecuzione può crescere.","Hai centrato il brief con personalità.","C'è un'idea forte, serve più controllo sul risultato.","La tua presenza scenica ha dominato la stanza.","Un risultato altalenante: alcuni momenti brillano, altri meno."];
const blankConfig:SimulatorFormConfig={queenCount:"12",customCount:"12",premiereFormat:"NORMAL",returningFormat:"NONE",seasonFormat:"REGULAR",finaleFormat:"TOP3",disableDouble:false,challengeRiggory:false,lipsyncRiggory:false,immunity:false,goldenBeaver:false,fameGames:false,lalaparuzaSmackdown:false,slayOff:false,reunionSmackdown:false,chocolateBar:false,chocolateMode:"RANDOM",chocolateQueenId:"",solidBackground:false};
export function DragRaceSeasonSimulator({userId,franchises,seasons,queens,savedSeasons,scoringRules}:Props){
 const db=useMemo(()=>createClient(),[]);
 const [stage,setStage]=useState<"setup"|"cast"|"episodes"|"finale"|"reunion"|"saved">("setup");const [episodeStep,setEpisodeStep]=useState(0);const [lipsyncStarted,setLipsyncStarted]=useState(false);const [lipsyncReady,setLipsyncReady]=useState(false);const [lipsyncRandomizing,setLipsyncRandomizing]=useState(false);const episodeAudioRef=useRef<HTMLAudioElement|null>(null);const finaleAudioRef=useRef<HTMLAudioElement|null>(null);const lipsyncTimerRef=useRef<number|null>(null);const finaleTimerRef=useRef<number|null>(null);
 const [config,setConfig]=useState<SimulatorFormConfig>({...blankConfig});
 const [selectedFranchises,setSelectedFranchises]=useState(franchises.map(x=>x.code));
 const [castMode,setCastMode]=useState<"RANDOM"|"CUSTOM"|"BY_SEASON">("RANDOM");
 const [cast,setCast]=useState<Queen[]>([]);
 const [castSlots,setCastSlots]=useState<Array<Queen|null>>([]);
 const [editingCastSlot,setEditingCastSlot]=useState<number|null>(null);
 const [selectedIds,setSelectedIds]=useState<string[]>([]);
 const [seasonId,setSeasonId]=useState("");
 const [queenSearch,setQueenSearch]=useState("");
 const [customName,setCustomName]=useState("");
 const [customImageUrl,setCustomImageUrl]=useState("");const [customSkills,setCustomSkills]=useState<QueenSkills>({...DEFAULT_QUEEN_SKILLS});
 const [customQueens,setCustomQueens]=useState<Queen[]>([]);const [castSkillOverrides,setCastSkillOverrides]=useState<Record<string,Partial<QueenSkills>>>({});const [editingStatsQueenId,setEditingStatsQueenId]=useState<string|null>(null);
 const [uploading,setUploading]=useState(false);

 const [relationships,setRelationships]=useState<Relationship[]>([]);
 const [bottomSaveMode,setBottomSaveMode]=useState<"NONE"|"MANUAL">("NONE");
 const [bottomSaveBusy,setBottomSaveBusy]=useState(false);
 const [topWinnerManualPick,setTopWinnerManualPick]=useState(false);
 const [eliminationChoiceMode,setEliminationChoiceMode]=useState<"NONE"|"MANUAL">("NONE");
 const [showAbandonConfirm,setShowAbandonConfirm]=useState(false);
 const [usedSongIds,setUsedSongIds]=useState<string[]>([]);
 const [finaleSong,setFinaleSong]=useState<Song|null>(null);
 const [finaleLipsyncStarted,setFinaleLipsyncStarted]=useState(false);
 const [finaleLipsyncReady,setFinaleLipsyncReady]=useState(false);
 const [finaleManualPick,setFinaleManualPick]=useState(false);
 const [finaleRound,setFinaleRound]=useState<"SEMIFINALS"|"FINAL">("FINAL");
 const [finalePairings,setFinalePairings]=useState<string[][]>([]);
 const [finalePairIndex,setFinalePairIndex]=useState(0);
 const [finaleSemifinalWinners,setFinaleSemifinalWinners]=useState<string[]>([]);
 const [sessionId,setSessionId]=useState<string|null>(null);
 const [activeIds,setActiveIds]=useState<string[]>([]);
 const [eliminatedIds,setEliminatedIds]=useState<string[]>([]);
 const [episodes,setEpisodes]=useState<SimEpisode[]>([]);
 const [episodeNumber,setEpisodeNumber]=useState(1);
 const [storyExpanded,setStoryExpanded]=useState(false);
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
 const [resolvedFinaleFormat,setResolvedFinaleFormat]=useState<Exclude<FinaleFormat,"RANDOM">|null>(null);
 const [resolvedReturningFormat,setResolvedReturningFormat]=useState<SeasonSimulatorConfig["returningFormat"]|null>(null);
 const [starScores,setStarScores]=useState<Record<string,number>>({});
 const [pendingPlatinumPlunger,setPendingPlatinumPlunger]=useState(false);
 const [platinumPlungerHolders,setPlatinumPlungerHolders]=useState<string[]>([]);
 const [platinumPlungerUsedIds,setPlatinumPlungerUsedIds]=useState<string[]>([]);
 const [pendingReturning,setPendingReturning]=useState(false);const [pendingReturnReason,setPendingReturnReason]=useState<"RETURN_FORMAT"|"LALAPARUZA_SMACKDOWN"|null>(null);const [pendingFameGames,setPendingFameGames]=useState(false);const [pendingPorkchop,setPendingPorkchop]=useState(false);const [porkchopPairs,setPorkchopPairs]=useState<string[][]>([]);const [porkchopSelections,setPorkchopSelections]=useState<Record<number,string>>({});const [fameGamesDone,setFameGamesDone]=useState(false);const [fameGamesWinnerId,setFameGamesWinnerId]=useState("");const [lalaparuzaDone,setLalaparuzaDone]=useState(false);const [slayOffDone,setSlayOffDone]=useState(false);const [reunionDone,setReunionDone]=useState(false);const [reunionWinnerId,setReunionWinnerId]=useState("");
 const [returningQueenChoice,setReturningQueenChoice]=useState("");const [lateQueenId,setLateQueenId]=useState("");const [legacyEliminationId,setLegacyEliminationId]=useState("");const [juryVotes,setJuryVotes]=useState<Record<string,number>>({});const [juryTopTwo,setJuryTopTwo]=useState<string[]>([]);
 const [fameScores,setFameScores]=useState<Record<string,number>>({});
 const [chocolateUsed,setChocolateUsed]=useState(false);
 const [premiereGroupTwo,setPremiereGroupTwo]=useState<string[]>([]);
 const [premiereSurvivors,setPremiereSurvivors]=useState<string[]>([]);

 const pool=useMemo(()=>queens.filter(q=>q.franchiseCodes.some(c=>selectedFranchises.includes(c))).map(q=>{const resolved=resolveQueenSkills(q.name,{...q.skills,...castSkillOverrides[q.id]},q.aliases);return {...q,skills:resolved.skills,skillSource:resolved.source};}),[queens,selectedFranchises]);
 const selectedSeason=seasons.find(s=>s.id===seasonId);
 const customCount=Math.max(4,Math.min(32,Number(config.customCount)||4));
 const desired=castMode==="BY_SEASON"&&selectedSeason?selectedSeason.cast_ids.length:config.queenCount==="CUSTOM"?customCount:Number(config.queenCount);
 const finaleFormatForDisplay=resolvedFinaleFormat??(config.finaleFormat==="RANDOM"?"TOP3":config.finaleFormat);
 const finaleIsBracket=finaleFormatForDisplay==="LFTC"||finaleFormatForDisplay==="LFTF";
 const finaleDisplayIds=finaleIsBracket&&finaleRound==="SEMIFINALS"?(finalePairings[finalePairIndex]??finalists.slice(0,2)):finalists;
 const seasonCast:Queen[]=selectedSeason?selectedSeason.cast_ids.map((id:string)=>queens.find(q=>q.id===id)).filter((q):q is Queen=>Boolean(q)).map(q=>{const resolved=resolveQueenSkills(q.name,q.skills,q.aliases);return {...q,skills:resolved.skills,skillSource:resolved.source};}):[];
 const suggestions=queenSearch.trim()?pool.filter(q=>q.name.toLowerCase().includes(queenSearch.toLowerCase())||(q.aliases??[]).some(a=>a.toLowerCase().includes(queenSearch.toLowerCase()))).slice(0,12):[];
 const queenMap=useMemo(()=>new Map([...queens,...customQueens].map(q=>{const resolved=resolveQueenSkills(q.name,q.skills,q.aliases);return [q.id,{...q,skills:resolved.skills,skillSource:resolved.source}] as const;})),[queens,customQueens]);
 const currentCast=cast.length?cast:castMode==="BY_SEASON"?seasonCast:[...queens.filter(q=>selectedIds.includes(q.id)),...customQueens.filter(q=>selectedIds.includes(q.id))];
 const setSetting=(key:keyof SimulatorFormConfig,value:string|boolean)=>setConfig(old=>({...old,[key]:value} as SimulatorFormConfig));
 function rankQueensForFinale(ids:string[],rows:SimEpisode[],format:string){
  const scoreMap=new Map(scoringRules.map(rule=>[rule.placement_key,Number(rule.score)]));
  const finalTeams=rows[rows.length-1]?.teamGroups?.filter(team=>team.some(id=>ids.includes(id))).map(team=>team.filter(id=>ids.includes(id)))??[];
  if(config.seasonFormat==="TEAMS"&&finalTeams.length){
   const rankedTeams=finalTeams.map(team=>({team,score:team.reduce((sum,id)=>{const values=rows.map(ep=>ep.placements[id]).filter((placement):placement is Placement=>Boolean(placement)&&scoreMap.has(placement));return sum+values.reduce((total,placement)=>total+(scoreMap.get(placement)??0),0);},0)/Math.max(1,team.length)})).sort((a,b)=>b.score-a.score);
   return rankedTeams.flatMap(row=>row.team);
  }
  return ids.map(id=>{
   const values=rows.map(ep=>ep.placements[id]).filter((placement):placement is Placement=>Boolean(placement)&&scoreMap.has(placement)).map(placement=>scoreMap.get(placement)??0);
   const ppe=values.length?values.reduce((sum,value)=>sum+value,0)/values.length:0;
   const wins=rows.filter(ep=>ep.challengeWinnerId===id||ep.challengeWinnerIds?.includes(id)).length;
   const stars=starScores[id]??0;
   return{id,ppe,wins,stars};
  }).sort((a,b)=>format==="JURY"?(b.ppe-a.ppe)||(b.wins-a.wins):config.seasonFormat==="ALL_WINNERS"?(b.stars-a.stars)||(b.wins-a.wins):(b.wins-a.wins)||(b.ppe-a.ppe)).map(row=>row.id);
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
   const queen:Queen={id:"custom-"+crypto.randomUUID(),name,aliases:[],image_url:imageUrl,image_path:imagePath,franchiseCodes:["CUSTOM"],custom:true,skills:{...customSkills},skillSource:"catalog-custom"};
   setCustomQueens(old=>[...old,queen]);setSelectedIds(old=>[...old,queen.id]);setCustomName("");setCustomImageUrl("");setCustomSkills({...DEFAULT_QUEEN_SKILLS});
  }catch(e){setNotice(e instanceof Error?e.message:"Impossibile aggiungere la Queen.");}
  finally{setUploading(false);}
 }
 function buildRandomRelationships(list:Queen[]){
  const pairs:Array<[Queen,Queen]>=[];
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)pairs.push([list[i],list[j]]);
  const edgeCount=Math.min(pairs.length,Math.max(list.length,Math.ceil(list.length*1.65)));
  return shuffle(pairs).slice(0,edgeCount).map(([a,b])=>({id:crypto.randomUUID(),a:a.id,b:b.id,type:pick(RELATIONS)??"Rivali",strength:Math.floor(Math.random()*66)+25,history:["Relazione iniziale"]}));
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
 function buildEpisodeNarrative(number:number,challenge:string,active:string[],previousEpisode?:SimEpisode){
  const nameOf=(id:string)=>queenMap.get(id)?.name??"una Queen";
  const activeNames=shuffle(active.map(id=>queenMap.get(id)?.name).filter((name):name is string=>Boolean(name)));
  const relation=pick(relationships);
  const openers=[
   "Il Werk Room si riempie di commenti a caldo: nessuna ha ancora digerito del tutto l'ultimo verdetto.",
   "Le Queen rientrano in Werk Room e l'atmosfera è tutt'altro che rilassata: c'è chi festeggia e chi ha qualcosa da dimostrare.",
   "Tra ritocchi al look e confessionali al vetriolo, la nuova giornata comincia con gli equilibri della gara ancora scossi.",
   "La settimana riparte, ma il backstage è ancora concentrato su quello che è successo sul palco."
  ];
  const firstEpisodeOpeners=[
   "Le porte del Werk Room si aprono: nuove personalità, prime occhiate strategiche e nessuna intenzione di passare inosservata.",
   "È il momento di dare il via alla competizione. Le Queen prendono possesso del Werk Room e iniziano a studiarsi a vicenda.",
   "Nuova stagione, nuove rivalità potenziali: le concorrenti entrano in Werk Room pronte a lasciare il segno."
  ];
  let recap="";
  if(previousEpisode){
   const winnerIds=[...new Set([previousEpisode.challengeWinnerId,...(previousEpisode.challengeWinnerIds??[])])].filter(Boolean);
   const winners=winnerIds.map(nameOf);
   const highs=Object.entries(previousEpisode.placements).filter(([,placement])=>placement==="HIGH").map(([id])=>nameOf(id));
   const lows=Object.entries(previousEpisode.placements).filter(([,placement])=>placement==="LOW"||placement==="BTM2").map(([id])=>nameOf(id));
   const eliminated=(previousEpisode.eliminatedIds??[]).map(nameOf);
   const winner=pick(winners);
   const high=pick(highs);
   const low=pick(lows);
   const winnerLines=[
    winner?winner+" arriva ancora con l'adrenalina della vittoria: adesso tutte si chiedono se riuscirà a confermarsi.":"",
    winner?"La vittoria di "+winner+" ha cambiato il clima in Werk Room: complimenti sinceri da alcune, sorrisi un po' tirati da altre.":"",
    winner?"Dopo il trionfo di "+winner+", la concorrenza sa che il livello si è alzato.":""
   ].filter(Boolean);
   const highLines=[
    high?"Anche "+high+" vuole capitalizzare l'ottima prova precedente e dimostrare che non è stato un colpo di fortuna.":"",
    high?"La buona performance di "+high+" ha acceso nuove aspettative: ora serve continuità.":""
   ].filter(Boolean);
   const lowLines=[
    low?"Per "+low+" è tempo di riscatto dopo una settimana complicata: un altro passo falso potrebbe costare caro.":"",
    low?""+low+" sente ancora il peso dell'ultimo giudizio e cerca una risposta immediata.":""
   ].filter(Boolean);
   const exitLines=[
    eliminated.length?eliminated.join(" e ")+" non sono più in gara, ma la loro uscita continua a pesare sulle concorrenti.":"",
    eliminated.length?"L'ultima eliminazione ha lasciato un vuoto nel Werk Room e qualche alleanza da riorganizzare.":""
   ].filter(Boolean);
   const recapOptions=[...winnerLines,...highLines,...lowLines,...exitLines];
   recap=shuffle(recapOptions).slice(0,Math.min(2,recapOptions.length)).join(" ");
   if(!recap)recap="La classifica della scorsa settimana ha rimescolato le carte e tutte cercano il proprio spazio.";
   recap="Nella scorsa puntata, "+previousEpisode.challenge+" ha lasciato il segno. "+recap;
  }else{
   recap=pick(firstEpisodeOpeners)??firstEpisodeOpeners[0];
  }
  const castLine=activeNames.length>=3?pick([
   activeNames.slice(0,3).join(", ")+" si ritrovano al centro dei primi pettegolezzi della giornata.",
   "Gli sguardi corrono soprattutto tra "+activeNames.slice(0,3).join(", ")+": tra strategie e confessionali, nessuna vuole scoprirsi troppo.",
   activeNames.slice(0,3).join(", ")+" hanno idee molto diverse su come affrontare la settimana."
  ])??"":activeNames.join(" e ")+" cercano di capire come muoversi.";
  const transition=pick([
   "La produzione non lascia molto tempo per riprendersi: la nuova prova è già alle porte.",
   "Ma non c'è spazio per restare a rimuginare: è arrivato il momento di cambiare registro.",
   "Tra una confidenza e una frecciatina, arriva la comunicazione che rimette tutte in movimento."
  ])??"";
  const challengeLead=pick([
   "Questa settimana il palco mette alla prova le concorrenti con",
   "La nuova sfida sarà",
   "Ora è il momento di affrontare"
  ])??"La nuova prova è";
  const relationship=relation?relationshipStory(relation):"Nel backstage si intrecciano alleanze e rivalità ancora tutte da decifrare.";
  const ending=pick([
   "Chi saprà trasformare la pressione in una performance memorabile?",
   "Per qualcuna è l'occasione del riscatto; per altre, un nuovo rischio da gestire.",
   "Una cosa è certa: questa prova potrebbe cambiare ancora una volta gli equilibri della gara.",
   "Le alleanze saranno utili, ma alla fine a parlare sarà la performance."
  ])??"La gara continua.";
  return [pick(number===1?firstEpisodeOpeners:openers)??"",recap,castLine,transition,challengeLead+" "+challenge+".",relationship,ending].filter(Boolean).join(" ");
 }
 function generateEpisode(number:number,active:string[]):SimEpisode{
  const live:Queen[]=active.reduce<Queen[]>((list,id)=>{const q=queenMap.get(id);if(q)list.push(q);return list;},[]);
  const history:Partial<Record<ChallengeKind,number>>={};
  for(const ep of episodes){if(ep.challengeKind)history[ep.challengeKind]=(history[ep.challengeKind]??0)+1;}
  const forcedKind:ChallengeKind|undefined=number<=2&&config.premiereFormat==="DOUBLE_TALENT_SHOW"?"TALENT_SHOW":number<=2&&config.premiereFormat==="DOUBLE_GIRL_GROUPS"?"GIRL_GROUP":undefined;
  const slayOffEpisode=config.slayOff&&!slayOffDone&&active.length===8;
  const porkchopPremiereGroup=config.premiereFormat==="PORKCHOP"&&premiereGroupTwo.length>0&&number<=2;
  const challenge=slayOffEpisode?CHALLENGE_DEFINITIONS.find(item=>item.kind==="LIPSYNC_SMACKDOWN")??chooseChallenge(history):forcedKind?CHALLENGE_DEFINITIONS.find(item=>item.kind===forcedKind)??chooseChallenge(history):chooseChallenge(history);
  let ranked=slayOffEpisode?rankLipsyncShowdown(live):rankEpisodePerformances(live,challenge,{challengeRiggory:config.challengeRiggory});
  let teamGroups:string[][]=[];
  if(config.seasonFormat==="TEAMS"){
   const shuffledIds=shuffle(live.map(queen=>queen.id));const teamCount=live.length>=9?3:2;teamGroups=Array.from({length:teamCount},()=>[] as string[]);shuffledIds.forEach((id,index)=>teamGroups[index%teamCount].push(id));
   const scoreMap=new Map(ranked.scores.map(score=>[score.queenId,score.combinedScore]));
   const rankedTeams=teamGroups.map(team=>({ids:team,score:team.reduce((sum,id)=>sum+(scoreMap.get(id)??0),0)/Math.max(1,team.length)})).sort((a,b)=>a.score-b.score);
   const winnerTeam=rankedTeams[0]?.ids??[];const highTeam=rankedTeams[1]?.ids??[];const bottomTeam=rankedTeams[rankedTeams.length-1]?.ids??[];
   ranked={...ranked,winnerIds:winnerTeam,highIds:highTeam,lowId:null,bottomIds:bottomTeam,safeIds:rankedTeams.slice(2,-1).flatMap(team=>team.ids)};
  }
  const assassinPool=config.seasonFormat==="LIPSYNC_ASSASSIN"?pool.filter(queen=>!cast.some(member=>member.id===queen.id)):[];
  const assassinFallback=config.seasonFormat==="LIPSYNC_ASSASSIN"?queens.filter(queen=>!cast.some(member=>member.id===queen.id)):[];
  const assassin=assassinPool.length?pick(assassinPool):assassinFallback.length?pick(assassinFallback):null;
  const challengeWinnerId=ranked.winnerIds[0]??active[0];
  const bottomThree=[...new Set([...ranked.bottomIds,...(ranked.lowId?[ranked.lowId]:[])])];
  const saveType=config.goldenBeaver&&number<=getGoldenBeaverEpisodeLimit(cast.length)?"GOLDEN_BEAVER":config.immunity&&number<=getImmunityEpisodeLimit(cast.length)?"IMMUNITY":null;
  const doublePremiere=["DOUBLE","DOUBLE_NO_ELIMINATION","DOUBLE_TALENT_SHOW","DOUBLE_GIRL_GROUPS","RATE_A_QUEEN"].includes(config.premiereFormat)&&premiereGroupTwo.length>0&&number<=2;
  const noElimination=(number===1&&(config.premiereFormat==="NO_ELIMINATION"||config.premiereFormat==="SLAYERS"))||doublePremiere||config.seasonFormat==="ALL_WINNERS"||slayOffEpisode||porkchopPremiereGroup;
  const bottomIds=noElimination?[]:saveType?bottomThree:config.premiereFormat==="UK3"&&number===1?bottomThree:ranked.bottomIds;
  const placements:Record<string,Placement>={},episodeComments:Record<string,string>={};
  for(const q of live){
   placements[q.id]=ranked.winnerIds.includes(q.id)?"WIN":ranked.highIds.includes(q.id)?"HIGH":slayOffEpisode?"SAFE":q.id===ranked.lowId?"LOW":ranked.bottomIds.includes(q.id)?"BTM2":"SAFE";
   episodeComments[q.id]=pick(comments)??comments[0];
  }

  const lipsyncScores:Record<string,number>={};
  for(const id of [...new Set([...bottomThree,...ranked.scores.slice(0,2).map(score=>score.queenId)])]){const q=queenMap.get(id);if(q)lipsyncScores[id]=scoreLipsyncPerformance(resolveQueenSkills(q.name,q.skills,q.aliases).skills,{favoritism:q.favoritism??0,unfavoritism:q.unfavoritism??0,riggory:config.lipsyncRiggory});}
  const lipsyncPair=noElimination||config.seasonFormat==="LIPSYNC_ASSASSIN"?[]:saveType?bottomThree.slice(0,2):config.premiereFormat==="UK3"&&number===1?bottomThree:ranked.bottomIds;
  const lipsyncWinnerId:string|null=null;
  const eliminatedId:string|null=null;
  const outcome=noElimination?"NO_ELIMINATION":config.seasonFormat==="LIPSYNC_ASSASSIN"?"ELIMINATION":resolveDoubleOutcome(lipsyncPair.map(id=>lipsyncScores[id]??0),active.length,config.disableDouble);
  const mini=pick([...MINI_CHALLENGES])??null;
  const miniChallengeWinnerId=mini?(pick(live)?.id??null):null;
  const rewards=["Un vantaggio nella scelta dell'ordine della prossima challenge.","Un premio in denaro e una fornitura di prodotti beauty.","Un invito esclusivo a una masterclass drag.","La possibilità di assegnare i ruoli nella prossima prova.","Un vantaggio strategico da utilizzare nell'episodio successivo."];
  const specialEvent=slayOffEpisode?"SLAY_OFF":porkchopPremiereGroup?"PORKCHOP":doublePremiere?config.premiereFormat:number===1?config.premiereFormat:config.premiereFormat==="LATE_ENTRY"&&number===2&&lateQueenId?"LATE_ENTRY":null;
  const challengeScores=Object.fromEntries(ranked.scores.map(score=>[score.queenId,score.challengeScore]));
  const runwayScores=Object.fromEntries(ranked.scores.map(score=>[score.queenId,score.runwayScore]));
  const starsAwarded=config.seasonFormat==="ALL_WINNERS"?ranked.scores.slice(0,2).map(score=>score.queenId):[];
  return {number,title:`Episodio ${number} · ${challenge.label}`,challenge:challenge.label,challengeKind:challenge.kind,miniChallenge:mini,miniChallengeWinnerId,miniReward:mini?pick(rewards)??rewards[0]:null,narrative:buildEpisodeNarrative(number,challenge.label,active,episodes[episodes.length-1]),judgeFormat:config.seasonFormat,eliminatedId,placements,comments:episodeComments,challengeWinnerId,challengeWinnerIds:config.seasonFormat==="TEAMS"?ranked.winnerIds:ranked.scores.slice(0,(slayOffEpisode||porkchopPremiereGroup||((number===1)&&(config.premiereFormat==="NO_ELIMINATION"||config.premiereFormat==="SLAYERS"||config.premiereFormat==="UK3"))||config.seasonFormat==="THAILAND"||config.seasonFormat==="LIPSYNC_FOR_YOUR_LEGACY"||config.seasonFormat==="ALL_WINNERS"||doublePremiere)?2:3).map(score=>score.queenId),bottomIds,savedQueenId:null,songId:null,song:null,lipsyncWinnerId,lipsyncWinnerIds:lipsyncWinnerId?[lipsyncWinnerId]:[],immuneId:saveType==="IMMUNITY"?challengeWinnerId:null,goldenBeaverSaveId:null,outcome,eliminatedIds:[],untucked:true,completed:false,challengeScores,runwayScores,lipsyncScores,saveAvailable:Boolean(saveType&&bottomThree.length===3),saveType,specialEvent,starsAwarded,premiereGroup:doublePremiere||porkchopPremiereGroup?(premiereSurvivors.length?"Premiere 2 · secondo gruppo":"Premiere 1 · primo gruppo"):null,teamGroups,assassinId:assassin?.id??null};
 }
 function updateRelationshipEvents(ep:SimEpisode,eliminated:string[]){return relationships.map(rel=>{const bothBottom=ep.bottomIds.includes(rel.a)&&ep.bottomIds.includes(rel.b);const winnerInPair=ep.challengeWinnerId===rel.a||ep.challengeWinnerId===rel.b;const eliminationInPair=eliminated.includes(rel.a)||eliminated.includes(rel.b);const delta=bothBottom?-12:winnerInPair?8:eliminationInPair?5:0;const a=queenMap.get(rel.a)?.name??"Una Queen";const b=queenMap.get(rel.b)?.name??"un'altra Queen";const event=bothBottom?a+" e "+b+" finiscono entrambe in difficoltà: la tensione tra loro aumenta.":winnerInPair?a+" o "+b+" conquista la vittoria; l'altra deve decidere se festeggiare o rosicare.":eliminationInPair?a+" e "+b+" affrontano un'uscita che cambia gli equilibri del loro rapporto.":null;return{...rel,strength:Math.max(0,Math.min(100,rel.strength+delta)),history:event?[...rel.history,"Episodio "+ep.number+": "+event]:rel.history};});}
 async function persistActive(nextEpisodes:SimEpisode[],nextActive:string[],nextEliminated:string[],nextRelationships:Relationship[],overrides:Record<string,unknown>={}){
  if(!sessionId)return;
  const state={stage:"EPISODES",config,cast,episodes:nextEpisodes,activeIds:nextActive,eliminatedIds:nextEliminated,relationships:nextRelationships,episodeNumber,finalists,currentEpisode:null,episodeStep:0,lateQueenId,resolvedFinaleFormat,resolvedReturningFormat,starScores,fameScores,pendingPlatinumPlunger,platinumPlungerHolders,platinumPlungerUsedIds,chocolateUsed,premiereGroupTwo,premiereSurvivors,returningUsed,pendingReturning,pendingReturnReason,pendingFameGames,pendingPorkchop,porkchopPairs,porkchopSelections,fameGamesDone,fameGamesWinnerId,lalaparuzaDone,slayOffDone,reunionDone,reunionWinnerId,juryVotes,juryTopTwo,finaleRound,finalePairings,finalePairIndex,finaleSemifinalWinners,...overrides};
  const {error}=await db.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:state,p_status:"ACTIVE",p_summary:null});
  if(error)setNotice("La stagione continua, ma il salvataggio temporaneo non è riuscito.");
 }
 async function beginSeason(){
  const chosenRaw=castMode==="BY_SEASON"?seasonCast:castMode==="RANDOM"?castSlots.filter((queen):queen is Queen=>Boolean(queen)):currentCast;
  if(chosenRaw.length!==desired){setNotice("Completa il cast: servono "+desired+" Queen.");return;}
  if(new Set(chosenRaw.map(q=>q.id)).size!==chosenRaw.length){setNotice("Il cast non può contenere Queen duplicate.");return;}
  if(config.premiereFormat==="LATE_ENTRY"&&!chosenRaw.some(q=>q.id===lateQueenId)){setNotice("Scegli la Queen che entrerà dopo la premiere.");return;}
  const issues=validateSeasonConfig(config,chosenRaw.length);if(issues.length){setNotice(issues.map(item=>item.message).join(" "));return;}
  const chosen=chosenRaw.map(q=>{const resolved=resolveQueenSkills(q.name,q.skills,q.aliases);return {...q,skills:resolved.skills,skillSource:resolved.source};});
  let chocolateQueenId=config.chocolateBar?config.chocolateQueenId:"";
  if(config.chocolateBar&&config.chocolateMode==="RANDOM")chocolateQueenId=assignRandomChocolateQueen(chosen)??"";
  if(config.chocolateBar&&config.chocolateMode==="CHOOSABLE"&&!chosen.some(q=>q.id===chocolateQueenId)){setNotice("Scegli una Queen del cast che riceverà la Chocolate Bar.");return;}
  const finaleResolved=config.finaleFormat==="RANDOM"?resolveRandomFinale():config.finaleFormat;
  const returningResolved=config.returningFormat==="RANDOM_RETURN"?resolveRandomReturningFormat():config.returningFormat;
  const seasonConfig={...config,chocolateQueenId};const initialRelationships:Relationship[]=[];
  const doublePremiere=["DOUBLE","DOUBLE_NO_ELIMINATION","DOUBLE_TALENT_SHOW","DOUBLE_GIRL_GROUPS","RATE_A_QUEEN"].includes(config.premiereFormat);
  const porkchopMode=config.premiereFormat==="PORKCHOP";const shuffledCast=doublePremiere||porkchopMode?shuffle(chosen):chosen;
  const groupOne=porkchopMode?[]:doublePremiere?shuffledCast.slice(0,Math.ceil(shuffledCast.length/2)):shuffledCast;
  const groupTwo=doublePremiere?shuffledCast.slice(Math.ceil(shuffledCast.length/2)):[];
  const porkchopPairList:string[][]=[];if(porkchopMode){for(let i=0;i<shuffledCast.length;i+=2)porkchopPairList.push(shuffledCast.slice(i,i+2).map(q=>q.id));}
  const initialActiveIds=groupOne.map(q=>q.id).filter(id=>!(config.premiereFormat==="LATE_ENTRY"&&id===lateQueenId));
  setBusy(true);setNotice("");
  const configSnapshot={...seasonConfig,queenCount:desired,franchises:selectedFranchises,castMode,sourceSeasonId:castMode==="BY_SEASON"?seasonId:null,resolvedFinaleFormat:finaleResolved,resolvedReturningFormat:returningResolved};
  const state={stage:"EPISODES",config:configSnapshot,cast:chosen,lateQueenId,activeIds:initialActiveIds,premiereGroupTwo:groupTwo.map(q=>q.id),premiereSurvivors:[],eliminatedIds:[],episodes:[],relationships:initialRelationships,returningUsed:false,starScores:{},fameScores:{},pendingPlatinumPlunger:false,platinumPlungerHolders:[],platinumPlungerUsedIds:[],chocolateUsed:false,episodeNumber:1,resolvedFinaleFormat:finaleResolved,resolvedReturningFormat:returningResolved,pendingReturning:false,pendingReturnReason:null,pendingFameGames:false,pendingPorkchop:porkchopMode,porkchopPairs:porkchopPairList,porkchopSelections:{},fameGamesDone:false,fameGamesWinnerId:"",lalaparuzaDone:false,slayOffDone:false,reunionDone:false,reunionWinnerId:""};
  const {data,error}=await db.rpc("drag_race_create_session",{p_mode:"SEASON_SIMULATOR",p_config:configSnapshot,p_state:state});
  if(error){setNotice("Impossibile avviare la stagione: "+error.message);setBusy(false);return;}
  setConfig(old=>({...old,chocolateQueenId}));setCast(chosen);setRelationships(initialRelationships);setActiveIds(initialActiveIds);setPremiereGroupTwo(groupTwo.map(q=>q.id));setPremiereSurvivors([]);setEliminatedIds([]);setEpisodes([]);setEpisodeNumber(1);setSessionId(String(data));setUsedSongIds([]);setFinaleSong(null);setFinaleLipsyncStarted(false);setFinaleLipsyncReady(false);setFinaleRound("FINAL");setFinalePairings([]);setFinalePairIndex(0);setFinaleSemifinalWinners([]);setWinnerId("");setRunnerUpId("");setThirdId("");setLegacyEliminationId("");setReturningUsed(false);setPendingReturning(false);setPendingReturnReason(null);setPendingFameGames(false);setPendingPorkchop(porkchopMode);setPorkchopPairs(porkchopPairList);setPorkchopSelections({});setFameGamesDone(false);setFameGamesWinnerId("");setLalaparuzaDone(false);setSlayOffDone(false);setReunionDone(false);setReunionWinnerId("");setReturningQueenChoice("");setJuryVotes({});setJuryTopTwo([]);setResolvedFinaleFormat(finaleResolved);setResolvedReturningFormat(returningResolved);setStarScores({});setPendingPlatinumPlunger(false);setPlatinumPlungerHolders([]);setPlatinumPlungerUsedIds([]);setChocolateUsed(false);setFameScores({});setStage("episodes");setCurrentEpisode(null);setEpisodeStep(0);setBottomSaveMode("NONE");setEliminationChoiceMode("NONE");setTopWinnerManualPick(false);setBusy(false);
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
  function advanceEpisodeStep(){
  if(!currentEpisode)return;
  if(episodeStep===7&&currentEpisode.saveAvailable&&!currentEpisode.savedQueenId){setNotice("Seleziona chi viene salvata prima di procedere.");return;}
  if(episodeStep===7&&config.seasonFormat!=="LIPSYNC_ASSASSIN"&&!currentEpisode.lipsyncWinnerId){setNotice("Avvia il lipsync e seleziona la vincitrice prima di procedere.");return;}
  if(episodeStep===7&&["LIPSYNC_FOR_YOUR_LEGACY","LIPSYNC_ASSASSIN"].includes(config.seasonFormat)&&!legacyEliminationId){setNotice("La vincitrice deve scegliere chi eliminare dalla bottom two.");return;}
  if(episodeStep===5){chooseRandomTopWinner();setTopWinnerManualPick(false);}
  const nextStep=episodeStep===0&&!currentEpisode.miniChallenge?2:episodeStep===7?9:Math.min(9,episodeStep+1);
  if(sessionId)void db.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:{stage:"EPISODES",config,cast,episodes,activeIds,eliminatedIds,relationships,currentEpisode,episodeStep:nextStep,episodeNumber,lateQueenId,resolvedFinaleFormat,resolvedReturningFormat,starScores,fameScores,pendingPlatinumPlunger,platinumPlungerHolders,platinumPlungerUsedIds,chocolateUsed,premiereGroupTwo,premiereSurvivors,returningUsed,pendingReturning,pendingReturnReason,pendingFameGames,pendingPorkchop,porkchopPairs,porkchopSelections,fameGamesDone,fameGamesWinnerId,lalaparuzaDone,slayOffDone,reunionDone,reunionWinnerId,juryVotes,juryTopTwo},p_status:"ACTIVE",p_summary:null});
  setEpisodeStep(nextStep);
 }
 function startLipsync(){
   if(!currentEpisode?.song?.preview_url){setNotice("La preview del lipsync non è disponibile. Prova a caricare un altro brano.");return;}
   setCurrentEpisode(old=>old?({...old,lipsyncWinnerId:null,lipsyncWinnerIds:[],eliminatedId:null,eliminatedIds:[],outcome:old.outcome==="NO_ELIMINATION"?"NO_ELIMINATION":"ELIMINATION"}):old);
   setEliminationChoiceMode("NONE");setLipsyncStarted(true);setLipsyncReady(false);const player=episodeAudioRef.current;
   if(player){player.currentTime=0;void player.play().catch(()=>{setNotice("La preview non è riproducibile su questo dispositivo. Puoi comunque scegliere dopo due secondi.");});}
   if(lipsyncTimerRef.current!==null)window.clearTimeout(lipsyncTimerRef.current);
   lipsyncTimerRef.current=window.setTimeout(()=>setLipsyncReady(true),2000);
  }
  function chooseTopWinner(id:string){
  if(!currentEpisode)return;
  const allowed=[currentEpisode.challengeWinnerId,...(currentEpisode.challengeWinnerIds??[])].filter(Boolean);
  if(!allowed.includes(id))return;
  setCurrentEpisode(old=>{if(!old)return old;const placements={...old.placements};if(config.seasonFormat!=="TEAMS")for(const candidate of old.challengeWinnerIds??[])placements[candidate]=candidate===id?"WIN":"HIGH";let assassinScore:number|undefined;let assassinChallengeScore:number|undefined;let assassinWon:boolean|undefined;if(config.seasonFormat==="LIPSYNC_ASSASSIN"&&old.assassinId){const assassinQueen=queenMap.get(old.assassinId);const challengeQueen=queenMap.get(id);if(assassinQueen&&challengeQueen){const battle=scoreAssassinBattle({skills:resolveQueenSkills(challengeQueen.name,challengeQueen.skills,challengeQueen.aliases).skills,favoritism:challengeQueen.favoritism,unfavoritism:challengeQueen.unfavoritism},{skills:resolveQueenSkills(assassinQueen.name,assassinQueen.skills,assassinQueen.aliases).skills,favoritism:assassinQueen.favoritism,unfavoritism:assassinQueen.unfavoritism},config.lipsyncRiggory);assassinScore=battle.assassinScore;assassinChallengeScore=battle.challengeScore;assassinWon=battle.assassinWon;}}return {...old,challengeWinnerId:id,placements,immuneId:old.saveType==="IMMUNITY"?id:old.immuneId,assassinScore,assassinChallengeScore,assassinWon,starsAwarded:old.starsAwarded?.length?[id]:old.starsAwarded};});
  setTopWinnerManualPick(true);
 }
 function chooseRandomTopWinner(){if(!currentEpisode)return;const candidates=[currentEpisode.challengeWinnerId,...(currentEpisode.challengeWinnerIds??[])];const choice=pick(candidates);if(choice)chooseTopWinner(choice);}
  function chooseRandomEpisodeElimination(){
   if(!currentEpisode||!lipsyncReady||lipsyncRandomizing)return;
   const candidates=config.seasonFormat==="LIPSYNC_FOR_YOUR_LEGACY"?(currentEpisode.challengeWinnerIds??[]).slice(0,2):currentEpisode.bottomIds.filter(id=>id!==currentEpisode.savedQueenId).slice(0,config.seasonFormat==="TEAMS"?currentEpisode.bottomIds.length:currentEpisode.specialEvent==="UK3"?3:2);
   const choice=pick(candidates);if(!choice)return;
   setLipsyncRandomizing(true);
   if(lipsyncTimerRef.current!==null)window.clearTimeout(lipsyncTimerRef.current);
   lipsyncTimerRef.current=window.setTimeout(()=>{chooseEpisodeElimination(choice);setLipsyncRandomizing(false);},3000);
  }
 function chooseSavedQueen(id:string){
  if(!currentEpisode||!currentEpisode.saveAvailable||!currentEpisode.bottomIds.includes(id))return;
  const pair=currentEpisode.bottomIds.filter(candidate=>candidate!==id).slice(0,2);
  setCurrentEpisode(old=>old?({...old,savedQueenId:id,goldenBeaverSaveId:old.saveType==="GOLDEN_BEAVER"?id:null,lipsyncWinnerId:null,lipsyncWinnerIds:[],eliminatedId:null,eliminatedIds:[],outcome:"ELIMINATION"}):old);
  setBottomSaveMode("MANUAL");
 }
 function chooseEpisodeElimination(id:string){
  if(!currentEpisode)return;
  if(config.seasonFormat==="LIPSYNC_FOR_YOUR_LEGACY"){
   if(!(currentEpisode.challengeWinnerIds??[]).slice(0,2).includes(id))return;
   setCurrentEpisode(old=>old?({...old,challengeWinnerId:id,lipsyncWinnerId:id,lipsyncWinnerIds:[id],eliminatedId:null,eliminatedIds:[],outcome:"ELIMINATION"}):old);setTopWinnerManualPick(true);return;
  }
  if(currentEpisode.outcome==="NO_ELIMINATION"){
   if(!(currentEpisode.challengeWinnerIds??[]).slice(0,2).includes(id))return;
   setCurrentEpisode(old=>{if(!old)return old;const placements={...old.placements};if(config.seasonFormat!=="TEAMS")for(const candidate of old.challengeWinnerIds??[])placements[candidate]=candidate===id?"WIN":"HIGH";return {...old,placements,challengeWinnerId:id,lipsyncWinnerId:id,lipsyncWinnerIds:[id],eliminatedId:null,eliminatedIds:[],starsAwarded:config.seasonFormat==="ALL_WINNERS"?[id,id,...(old.challengeWinnerIds??[]).filter(candidate=>candidate!==id).slice(0,1)]:old.starsAwarded};});
   setTopWinnerManualPick(true);return;
  }
  const pair=currentEpisode.bottomIds.filter(candidate=>candidate!==currentEpisode.savedQueenId).slice(0,config.seasonFormat==="TEAMS"?currentEpisode.bottomIds.length:currentEpisode.specialEvent==="UK3"?3:2);
  if(!pair.includes(id))return;
  const eliminated=pair.filter(candidate=>candidate!==id).sort((a,b)=>(currentEpisode.lipsyncScores?.[a]??0)-(currentEpisode.lipsyncScores?.[b]??0))[0]??null;
  const outcome=resolveDoubleOutcome(pair.map(candidate=>currentEpisode.lipsyncScores?.[candidate]??0),activeIds.length,config.disableDouble);
  const eliminatedIds=outcome==="DOUBLE_SHANTAY"?[]:outcome==="DOUBLE_SASHAY"?pair:eliminated?[eliminated]:[];
  setCurrentEpisode(old=>old?({...old,lipsyncWinnerId:id,lipsyncWinnerIds:outcome==="DOUBLE_SHANTAY"?pair:[id],eliminatedId:eliminatedIds[0]??null,eliminatedIds,outcome}):old);
  setEliminationChoiceMode("MANUAL");
 }
function chooseLegacyElimination(id:string){if(!["LIPSYNC_FOR_YOUR_LEGACY","LIPSYNC_ASSASSIN"].includes(config.seasonFormat)||!currentEpisode?.bottomIds.includes(id)||id===currentEpisode.savedQueenId)return;setLegacyEliminationId(id);setCurrentEpisode(old=>old?({...old,eliminatedId:id,eliminatedIds:[id],outcome:"ELIMINATION"}):old);}
 async function completeEpisode(){
  if(!currentEpisode)return;
  if(["LIPSYNC_FOR_YOUR_LEGACY","LIPSYNC_ASSASSIN"].includes(config.seasonFormat)&&!legacyEliminationId){setNotice("La vincitrice del lipsync deve scegliere chi eliminare dalla bottom two.");return;}
  if(currentEpisode.saveAvailable&&!currentEpisode.savedQueenId){setNotice("Seleziona la Queen salvata dalla bottom prima di procedere.");return;}
  const pair=currentEpisode.bottomIds.filter(id=>id!==currentEpisode.savedQueenId).slice(0,config.seasonFormat==="TEAMS"?currentEpisode.bottomIds.length:currentEpisode.specialEvent==="UK3"?3:2);
  let removed:string[]=[];
  if(["LIPSYNC_FOR_YOUR_LEGACY","LIPSYNC_ASSASSIN"].includes(config.seasonFormat)&&legacyEliminationId)removed=[legacyEliminationId];
  else if(currentEpisode.outcome==="DOUBLE_SASHAY")removed=[...pair];
  else if(currentEpisode.outcome==="DOUBLE_SHANTAY"||currentEpisode.outcome==="NO_ELIMINATION")removed=[];
  else if(currentEpisode.eliminatedId)removed=[currentEpisode.eliminatedId];
  let nextChocolateUsed=chocolateUsed;
  let chocolateReveal:SimEpisode["chocolateReveal"]=null;
  if(config.chocolateBar&&removed.length){
   if(!chocolateUsed&&config.chocolateQueenId&&removed.includes(config.chocolateQueenId)){
    removed=removed.filter(id=>id!==config.chocolateQueenId);nextChocolateUsed=true;chocolateReveal="TICKET";
   }else chocolateReveal="NO_TICKET";
  }
  const finalPlacements={...currentEpisode.placements};for(const id of removed)finalPlacements[id]="ELIM";if(currentEpisode.savedQueenId)finalPlacements[currentEpisode.savedQueenId]="SAFE";if(currentEpisode.chocolateReveal==="TICKET"&&config.chocolateQueenId)finalPlacements[config.chocolateQueenId]="SAFE";const completedEpisode:SimEpisode={...currentEpisode,placements:finalPlacements,completed:true,eliminatedIds:removed,eliminatedId:removed[0]??null,chocolateReveal};
  const newEpisodes=[...episodes,completedEpisode];
  const newEliminated=[...eliminatedIds,...removed];
  let newActive=activeIds.filter(id=>!removed.includes(id));if(episodeNumber===1&&config.premiereFormat==="LATE_ENTRY"&&lateQueenId&&!newActive.includes(lateQueenId))newActive=[...newActive,lateQueenId];
  const newRelationships=updateRelationshipEvents(completedEpisode,removed);
  const newStars={...starScores};
  for(const id of completedEpisode.starsAwarded??[])newStars[id]=(newStars[id]??0)+1;
  const newlyEligible=config.seasonFormat==="ALL_WINNERS"?cast.filter(queen=>(newStars[queen.id]??0)>=3&&!platinumPlungerUsedIds.includes(queen.id)&&!platinumPlungerHolders.includes(queen.id)).map(queen=>queen.id):[];
  const nextPlungerHolders=[...platinumPlungerHolders,...newlyEligible];
  setPlatinumPlungerHolders(nextPlungerHolders);setPendingPlatinumPlunger(nextPlungerHolders.length>0);
  const newFameScores={...fameScores};
  if(config.fameGames){for(const id of removed){const queen=queenMap.get(id);if(queen){const raw=scoreFameGamesRunway({id:queen.id,name:queen.name,skills:queen.skills,aliases:queen.aliases});newFameScores[id]=(newFameScores[id]??0)+Math.max(0,35-raw);}}}
  setEpisodes(newEpisodes);setEliminatedIds(newEliminated);setLegacyEliminationId("");setRelationships(newRelationships);setStarScores(newStars);setFameScores(newFameScores);setChocolateUsed(nextChocolateUsed);setLegacyEliminationId("");if(currentEpisode.specialEvent==="SLAY_OFF")setSlayOffDone(true);
  if(premiereGroupTwo.length>0&&episodeNumber===1){
   setPremiereSurvivors([...activeIds]);setActiveIds([...premiereGroupTwo]);setEpisodeNumber(2);setCurrentEpisode(null);setEpisodeStep(0);setLipsyncStarted(false);setLipsyncReady(false);setBottomSaveMode("NONE");setEliminationChoiceMode("NONE");await persistActive(newEpisodes,premiereGroupTwo,newEliminated,newRelationships,{activeIds:premiereGroupTwo,premiereSurvivors:activeIds,episodeNumber:2,starScores:newStars,fameScores:newFameScores,platinumPlungerHolders:nextPlungerHolders,pendingPlatinumPlunger:nextPlungerHolders.length>0,platinumPlungerUsedIds,chocolateUsed:nextChocolateUsed});return;
  }
  if(premiereGroupTwo.length>0&&episodeNumber===2){
   const merged=[...premiereSurvivors,...newActive];setPremiereGroupTwo([]);setPremiereSurvivors([]);setActiveIds(merged);setEpisodeNumber(3);setCurrentEpisode(null);setEpisodeStep(0);setLipsyncStarted(false);setLipsyncReady(false);setBottomSaveMode("NONE");setEliminationChoiceMode("NONE");await persistActive(newEpisodes,merged,newEliminated,newRelationships,{activeIds:merged,premiereGroupTwo:[],premiereSurvivors:[],episodeNumber:3,starScores:newStars,fameScores:newFameScores,platinumPlungerHolders:nextPlungerHolders,pendingPlatinumPlunger:nextPlungerHolders.length>0,platinumPlungerUsedIds,chocolateUsed:nextChocolateUsed});return;
  }
  if(nextPlungerHolders.length){
   setActiveIds(newActive);setEliminatedIds(newEliminated);setEpisodeNumber(episodeNumber+1);setCurrentEpisode(null);setEpisodeStep(0);
   await persistActive(newEpisodes,newActive,newEliminated,newRelationships,{activeIds:newActive,eliminatedIds:newEliminated,episodeNumber:episodeNumber+1,starScores:newStars,fameScores:newFameScores,platinumPlungerHolders:nextPlungerHolders,pendingPlatinumPlunger:true,platinumPlungerUsedIds,chocolateUsed:nextChocolateUsed});
   return;
  }
  const returnFormat=resolvedReturningFormat??config.returningFormat;
  const finaleForReturn=resolvedFinaleFormat??(config.finaleFormat==="RANDOM"?"TOP3":config.finaleFormat);
  const lalaTriggered=config.lalaparuzaSmackdown&&!lalaparuzaDone&&newEliminated.length>0&&newActive.length<=Math.round(cast.length/2);
  if(lalaTriggered){setActiveIds(newActive);setEliminatedIds(newEliminated);setEpisodeNumber(episodeNumber+1);setCurrentEpisode(null);setPendingReturning(true);setPendingReturnReason("LALAPARUZA_SMACKDOWN");setReturningQueenChoice("");await persistActive(newEpisodes,newActive,newEliminated,newRelationships,{pendingReturning:true,pendingReturnReason:"LALAPARUZA_SMACKDOWN",fameScores:newFameScores,episodeNumber:episodeNumber+1});return;}
  const returnTriggered=shouldTriggerReturningFormat({format:returnFormat,activeCount:newActive.length,eliminatedCount:newEliminated.length,totalCast:cast.length,episodeNumber,finaleFormat:finaleForReturn,alreadyReturned:returningUsed});
  if(returnTriggered&&newEliminated.length){
   if(returnFormat==="RANDOM"){
    const returned=pick(newEliminated);
    if(returned){const returnedActive=[...newActive,returned];const returnedEliminated=newEliminated.filter(id=>id!==returned);setActiveIds(returnedActive);setEliminatedIds(returnedEliminated);setReturningUsed(true);setEpisodeNumber(episodeNumber+1);setCurrentEpisode(null);await persistActive(newEpisodes,returnedActive,returnedEliminated,newRelationships,{returningUsed:true,fameScores:newFameScores,starScores:newStars,chocolateUsed:nextChocolateUsed,episodeNumber:episodeNumber+1,slayOffDone:slayOffDone||currentEpisode.specialEvent==="SLAY_OFF",lalaparuzaDone:lalaparuzaDone});return;}
   }else{
    setActiveIds(newActive);setEliminatedIds(newEliminated);setEpisodeNumber(episodeNumber+1);setCurrentEpisode(null);setPendingReturning(true);setReturningQueenChoice("");await persistActive(newEpisodes,newActive,newEliminated,newRelationships,{pendingReturning:true,fameScores:newFameScores,starScores:newStars,chocolateUsed:nextChocolateUsed,episodeNumber:episodeNumber+1,slayOffDone:slayOffDone||currentEpisode.specialEvent==="SLAY_OFF",lalaparuzaDone:lalaparuzaDone});return;
   }
  }
  const allWinnersLimit=cast.length<=10?12:15;
  if(config.seasonFormat==="ALL_WINNERS"&&episodeNumber>=allWinnersLimit){
   const finalOrder=rankQueensForFinale(newActive,newEpisodes,"LFTC");const finalList=finalOrder.slice(0,4);const pairings=[[finalList[0],finalList[3]],[finalList[1],finalList[2]]];setFinalists(finalList);setFinaleRound("SEMIFINALS");setFinalePairings(pairings);setFinalePairIndex(0);setFinaleSemifinalWinners([]);setActiveIds(newActive);setCurrentEpisode(null);setStage("finale");void retryFinaleSong();setEpisodeNumber(episodeNumber+1);await persistActive(newEpisodes,newActive,newEliminated,newRelationships,{stage:"FINALE",activeIds:newActive,eliminatedIds:newEliminated,episodeNumber:episodeNumber+1,finalists:finalList,finaleRound:"SEMIFINALS",finalePairings:pairings,finalePairIndex:0,finaleSemifinalWinners:[],starScores:newStars,fameScores:newFameScores,platinumPlungerHolders:nextPlungerHolders,pendingPlatinumPlunger:nextPlungerHolders.length>0,platinumPlungerUsedIds,chocolateUsed:nextChocolateUsed});return;
  }
  const finaleFormat=resolvedFinaleFormat??(config.finaleFormat==="RANDOM"?"TOP3":config.finaleFormat);
  const target=getFinaleTarget(finaleFormat);
  if(newActive.length<=target){
   const finalOrder=rankQueensForFinale(newActive,newEpisodes,finaleFormat);const selectedFinalists=finalOrder.slice(0,target);const bracket=finaleFormat==="LFTC"||finaleFormat==="LFTF";const pairings=bracket&&selectedFinalists.length>=4?[[selectedFinalists[0],selectedFinalists[3]],[selectedFinalists[1],selectedFinalists[2]]]:[];const round=bracket?"SEMIFINALS":"FINAL";setFinalists(selectedFinalists);setFinaleRound(round);setFinalePairings(pairings);setFinalePairIndex(0);setFinaleSemifinalWinners([]);setActiveIds(newActive);setCurrentEpisode(null);setEpisodeNumber(episodeNumber+1);
   if(config.fameGames&&!fameGamesDone&&newEliminated.length){setPendingFameGames(true);setStage("episodes");await persistActive(newEpisodes,newActive,newEliminated,newRelationships,{stage:"FAME_GAMES",pendingFameGames:true,finalists:selectedFinalists,finaleRound:round,finalePairings:pairings,finalePairIndex:0,finaleSemifinalWinners:[],activeIds:newActive,eliminatedIds:newEliminated,episodeNumber:episodeNumber+1,starScores:newStars,fameScores:newFameScores,platinumPlungerHolders:nextPlungerHolders,pendingPlatinumPlunger:nextPlungerHolders.length>0,platinumPlungerUsedIds,chocolateUsed:nextChocolateUsed});return;}
   setStage("finale");void retryFinaleSong();await persistActive(newEpisodes,newActive,newEliminated,newRelationships,{stage:"FINALE",activeIds:newActive,eliminatedIds:newEliminated,episodeNumber:episodeNumber+1,finalists:selectedFinalists,finaleRound:round,finalePairings:pairings,finalePairIndex:0,finaleSemifinalWinners:[],starScores:newStars,fameScores:newFameScores,platinumPlungerHolders:nextPlungerHolders,pendingPlatinumPlunger:nextPlungerHolders.length>0,platinumPlungerUsedIds,chocolateUsed:nextChocolateUsed});return;
  }
  setActiveIds(newActive);setEpisodeNumber(episodeNumber+1);setCurrentEpisode(null);setEpisodeStep(0);setLipsyncStarted(false);setLipsyncReady(false);setBottomSaveMode("NONE");setEliminationChoiceMode("NONE");setTopWinnerManualPick(false);await persistActive(newEpisodes,newActive,newEliminated,newRelationships,{activeIds:newActive,eliminatedIds:newEliminated,episodeNumber:episodeNumber+1,starScores:newStars,fameScores:newFameScores,platinumPlungerHolders:nextPlungerHolders,pendingPlatinumPlunger:nextPlungerHolders.length>0,platinumPlungerUsedIds,chocolateUsed:nextChocolateUsed});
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
 async function saveSeason(skipReunion=false,reunionWinnerOverride?:string){
  if(config.reunionSmackdown&&!reunionDone&&!skipReunion&&eliminatedIds.length){setStage("reunion");setNotice("");return;}
  if(!sessionId||!winnerId||!finaleLipsyncReady){setNotice("Completa il Lipsync for the Crown e scegli la vincitrice prima di salvare.");return;}
  setBusy(true);setNotice("");
  const trackRecord=createTrackRecord();
  const record={config,franchiseCodes:selectedFranchises,cast,episodes,finale:{finalists,winnerId,runnerUpId,thirdId,finaleRound,finalePairings,finaleSemifinalWinners,format:resolvedFinaleFormat??config.finaleFormat,returningFormat:resolvedReturningFormat??config.returningFormat,starScores,fameScores,juryVotes,juryTopTwo,song:finaleSong},relationships,trackRecord,placementColors:Object.fromEntries(scoringRules.map(rule=>[rule.placement_key,rule.color])),fameGames:config.fameGames?{scores:fameScores,winnerId:fameGamesWinnerId}:null,reunionWinnerId:reunionWinnerOverride??reunionWinnerId,createdAt:new Date().toISOString()};
  const stats={winnerId,runnerUpId,thirdId,episodes:episodes.length,queenCount:cast.length,queenStatistics:computeStatistics(trackRecord),fameGamesWinner:config.fameGames?Object.entries(fameScores).sort((a,b)=>b[1]-a[1])[0]?.[0]??null:null};
  const seasonTitle=title.trim()||("Drag Race · "+cast.length+" Queen · "+new Date().toLocaleDateString("it-IT"));
  const summary={completed:1,wins:1,losses:0,percentage:100,winnerId,runnerUpId,thirdId,finaleSongId:finaleSong?.id??null,episodes:episodes.length,queenCount:cast.length};
  const state={stage:"COMPLETED",winnerId,runnerUpId,thirdId,episodes:episodes.length,queenCount:cast.length};
  const {data:savedSeasonId,error}=await db.rpc("drag_race_save_season",{p_session_id:sessionId,p_title:seasonTitle,p_season_data:record,p_statistics:stats,p_state:state,p_summary:summary});
  if(error||!savedSeasonId){setNotice("Salvataggio non riuscito: "+(error?.message??"Risposta non valida dal server."));setBusy(false);return;}
  setSavedId(savedSeasonId);setBusy(false);setStage("saved");
 }
 async function confirmPorkchopPremiere(){
  if(!pendingPorkchop||porkchopPairs.some((pair,index)=>!porkchopSelections[index]||!pair.includes(porkchopSelections[index])))return;
  const winners=porkchopPairs.map((_,index)=>porkchopSelections[index]);const losers=porkchopPairs.flat().filter(id=>!winners.includes(id));
  setPendingPorkchop(false);setActiveIds(winners);setPremiereGroupTwo(losers);setPremiereSurvivors([]);setEpisodeNumber(1);setCurrentEpisode(null);setEpisodeStep(0);
  if(sessionId){const state={stage:"EPISODES",config,cast,lateQueenId,episodes,activeIds:winners,premiereGroupTwo:losers,premiereSurvivors:[],eliminatedIds,relationships,episodeNumber:1,pendingPorkchop:false,porkchopPairs,porkchopSelections};const {error}=await db.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:state,p_status:"ACTIVE",p_summary:null});if(error)setNotice("Il torneo Porkchop è stato registrato, ma il salvataggio temporaneo non è riuscito.");}
 }
 async function confirmReunionWinner(id:string){if(!eliminatedIds.includes(id))return;setReunionWinnerId(id);setReunionDone(true);await saveSeason(true,id);}
 async function confirmReturningQueen(id:string){
  if(!pendingReturning||!eliminatedIds.includes(id))return;
  const nextActive=[...activeIds,id];const nextEliminated=eliminatedIds.filter(candidate=>candidate!==id);
  const isLala=pendingReturnReason==="LALAPARUZA_SMACKDOWN";
  setActiveIds(nextActive);setEliminatedIds(nextEliminated);setPendingReturning(false);setReturningQueenChoice("");if(isLala)setLalaparuzaDone(true);else setReturningUsed(true);setPendingReturnReason(null);
  setNotice(`${queenMap.get(id)?.name??"La Queen"} rientra ufficialmente nella competizione.`);
  if(sessionId){const state={stage:"EPISODES",config,cast,episodes,activeIds:nextActive,eliminatedIds:nextEliminated,relationships,currentEpisode:null,episodeNumber,resolvedFinaleFormat,resolvedReturningFormat,starScores,fameScores,pendingPlatinumPlunger,platinumPlungerHolders,platinumPlungerUsedIds,pendingReturning:false,pendingReturnReason:null,pendingFameGames,fameGamesDone,lalaparuzaDone:isLala?true:lalaparuzaDone,chocolateUsed,premiereGroupTwo,premiereSurvivors,returningUsed:isLala?returningUsed:true};const {error}=await db.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:state,p_status:"ACTIVE",p_summary:null});if(error)setNotice("Rientro registrato, ma il salvataggio temporaneo non è riuscito.");}
 }
 async function choosePlatinumPlungerTarget(targetId:string){
  const holderId=platinumPlungerHolders[0];
  if(!pendingPlatinumPlunger||!holderId||holderId===targetId||(starScores[targetId]??0)<=0)return;
  const nextScores={...starScores,[targetId]:Math.max(0,(starScores[targetId]??0)-1)};
  const nextHolders=platinumPlungerHolders.slice(1);
  const nextUsed=[...platinumPlungerUsedIds,holderId];
  setStarScores(nextScores);setPlatinumPlungerHolders(nextHolders);setPlatinumPlungerUsedIds(nextUsed);setPendingPlatinumPlunger(nextHolders.length>0);
  setNotice(`${queenMap.get(holderId)?.name??"La Queen"} usa il Platinum Plunger: ${queenMap.get(targetId)?.name??"la rivale"} perde una star.`);
  await persistActive(episodes,activeIds,eliminatedIds,relationships,{stage:stage==="finale"?"FINALE":"EPISODES",starScores:nextScores,platinumPlungerHolders:nextHolders,platinumPlungerUsedIds:nextUsed,pendingPlatinumPlunger:nextHolders.length>0});
 }
 async function confirmFameGamesWinner(id:string){
  if(!pendingFameGames||!eliminatedIds.includes(id))return;
  setFameGamesWinnerId(id);setPendingFameGames(false);setFameGamesDone(true);setStage("finale");setNotice(`${queenMap.get(id)?.name??"La Queen"} vince i Fame Games.`);
  if(sessionId){const state={stage:"FINALE",config,cast,episodes,activeIds,eliminatedIds,relationships,currentEpisode:null,episodeNumber,finalists,resolvedFinaleFormat,resolvedReturningFormat,starScores,fameScores,pendingFameGames:false,fameGamesDone:true,fameGamesWinnerId:id,chocolateUsed,premiereGroupTwo,premiereSurvivors,returningUsed};const {error}=await db.rpc("drag_race_update_session",{p_session_id:sessionId,p_state:state,p_status:"ACTIVE",p_summary:null});if(error)setNotice("Fame Games registrati, ma il salvataggio temporaneo non è riuscito.");}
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
  function startFinale(skipPreview=false){
   const finaleFormat=resolvedFinaleFormat??(config.finaleFormat==="RANDOM"?"TOP3":config.finaleFormat);
   if(finaleFormat==="JURY"&&!juryTopTwo.length){
    const votes:Record<string,number>=Object.fromEntries(finalists.map(id=>[id,0]));
    const recordRank=rankQueensForFinale(finalists,episodes,"JURY");
    const recordScore=new Map(recordRank.map((id,index)=>[id,recordRank.length-index]));
    const jury=eliminatedIds;
    for(const jurorId of jury){
     const ballot=finalists.map(id=>({id,record:recordScore.get(id)??0,random:Math.random()*4})).sort((a,b)=>(b.record*8+b.random)-(a.record*8+a.random));
     if(ballot[0])votes[ballot[0].id]=(votes[ballot[0].id]??0)+2;
     if(ballot[1])votes[ballot[1].id]=(votes[ballot[1].id]??0)+1;
    }
    const topTwo=[...finalists].sort((a,b)=>(votes[b]??0)-(votes[a]??0)||(recordScore.get(b)??0)-(recordScore.get(a)??0)).slice(0,2);
    setJuryVotes(votes);setJuryTopTwo(topTwo);setNotice("La giuria ha scelto le due finaliste. Ora avvia il lipsync per la corona.");return;
   }
   if(!finaleSong?.preview_url&&!skipPreview){setNotice("La preview finale non è disponibile. Puoi proseguire senza anteprima.");return;}
   setFinaleLipsyncStarted(true);setFinaleLipsyncReady(false);const player=finaleAudioRef.current;
   if(player&&finaleSong?.preview_url){player.currentTime=0;void player.play().catch(()=>{setNotice("La preview finale non è riproducibile su questo dispositivo. Puoi comunque scegliere dopo due secondi.");});}
   if(finaleTimerRef.current!==null)window.clearTimeout(finaleTimerRef.current);
   finaleTimerRef.current=window.setTimeout(()=>setFinaleLipsyncReady(true),skipPreview?0:2000);
  }
  function chooseFinaleWinner(id:string){
   const finaleFormat=resolvedFinaleFormat??(config.finaleFormat==="RANDOM"?"TOP3":config.finaleFormat);
   const bracket=finaleFormat==="LFTC"||finaleFormat==="LFTF";
   const allowed=finaleFormat==="JURY"?juryTopTwo:bracket?finaleDisplayIds:finalists;
   if(!finaleLipsyncReady||!allowed.includes(id))return;
   finaleAudioRef.current?.pause();if(finaleTimerRef.current!==null)window.clearTimeout(finaleTimerRef.current);
   if(bracket&&finaleRound==="SEMIFINALS"){
    const winners=[...finaleSemifinalWinners,id];setFinaleSemifinalWinners(winners);setFinaleLipsyncStarted(false);setFinaleLipsyncReady(false);setFinaleSong(null);setFinaleManualPick(false);
    if(finalePairIndex===0){setFinalePairIndex(1);void retryFinaleSong();void persistActive(episodes,activeIds,eliminatedIds,relationships,{stage:"FINALE",finalists,finaleRound:"SEMIFINALS",finalePairings,finalePairIndex:1,finaleSemifinalWinners:winners});setNotice(`${queenMap.get(id)?.name??"La Queen"} vince la prima semifinale. Ora si sfidano le altre due finaliste.`);return;}
    setFinalists(winners);setFinaleRound("FINAL");setFinalePairIndex(0);void retryFinaleSong();void persistActive(episodes,activeIds,eliminatedIds,relationships,{stage:"FINALE",finalists:winners,finaleRound:"FINAL",finalePairings,finalePairIndex:0,finaleSemifinalWinners:winners});setNotice("Semifinali concluse. Le due vincitrici si sfidano per la corona.");return;
   }
   const rest=rankQueensForFinale(finalists.filter(item=>item!==id),episodes,finaleFormat);
   setWinnerId(id);setRunnerUpId(rest[0]??"");setThirdId(rest[1]??"");setFinaleManualPick(false);
  }
  function renderQueen(q:Queen,editable=false){const profile=resolveQueenSkills(q.name,{...q.skills,...castSkillOverrides[q.id]},q.aliases);const labels:Record<string,string>={acting:"Acting",comedy:"Comedy",dance:"Dance",design:"Design",improv:"Improv",runway:"Runway",lipsync:"Lipsync"};return <div className="ss-queen-mini" key={q.id} role="group" aria-label={q.name}>{q.image_url?<span className="ss-queen-mini-frame">{q.custom?<img src={q.image_url} alt=""/>:<QueenPhoto id={q.id} name={q.name} src={q.image_url} className="ss-queen-mini-image"/>}</span>:<span>{q.name.slice(0,1)}</span>}<strong>{q.name}</strong>{config.seasonFormat==="ALL_WINNERS"&&<small className="ss-star-count">★ {starScores[q.id]??0} stars</small>}{editable?<button type="button" className="ss-cast-custom-trigger" aria-expanded={editingStatsQueenId===q.id} onClick={()=>setEditingStatsQueenId(old=>old===q.id?null:q.id)}>Custom stat <span>{editingStatsQueenId===q.id?"−":"＋"}</span></button>:<small>{profile.source==="myrainboww"?"SOURCE STATS":profile.source==="catalog-custom"?"CUSTOM STATS":"BALANCED STATS"}</small>}<div className="ss-queen-skill-strip">{SKILL_KEYS.map(skill=><span key={skill} title={`${labels[skill]}: ${profile.skills[skill]}/15`}><i style={{width:`${profile.skills[skill]/15*100}%`}}/><b>{profile.skills[skill]}</b></span>)}</div>{editable&&editingStatsQueenId===q.id&&<div className="ss-custom-skills ss-cast-custom-skills"><strong>Modifica statistiche · 0–15</strong><div>{SKILL_KEYS.map(skill=><label key={skill}>{labels[skill]}<input type="number" min="0" max="15" step="1" value={profile.skills[skill]} onChange={event=>setCastSkillOverrides(old=>({...old,[q.id]:{...old[q.id],[skill]:Math.max(0,Math.min(15,Number(event.target.value)||0))}}))}/></label>)}</div></div>}</div>; }
 const finaleSongDetails=finaleSong;
  if(stage==="saved"){const trackRecord=createTrackRecord();return <main className="ss-page drag-race-pop-season-sim"><section className="ss-finish-card"><Crown size={38}/><span>STAGIONE SALVATA</span><h1>Herstory <em>made.</em></h1><p>La stagione è stata salvata nell&apos;archivio personale. Puoi creare un Renq con la classifica completa oppure esportare la Track Record.</p>{savedId&&<Link href={"/drag-race/season-simulator/saved/"+savedId}>Apri stagione salvata <ArrowRight size={16}/></Link>}{renqUrl?<Link className="ss-primary" href={renqUrl}>Apri il Renq creato <ArrowRight size={16}/></Link>:<button className="ss-primary" type="button" disabled={renqSaving} onClick={()=>void saveTrackRecordAsRenq()}>{renqSaving?<LoaderCircle size={15}/>:<Save size={15}/>} Salva Track Record come Renq</button>}<div className="ss-track-record-export-actions"><button type="button" disabled={exportBusy} onClick={()=>void exportTrackRecord("png")}>Esporta PNG</button><button type="button" disabled={exportBusy} onClick={()=>void exportTrackRecord("jpg")}>Esporta JPG</button></div><div className="ss-track-record-export-scroll"><div className="ss-track-record-export" ref={trackRecordExportRef}><header><span>RENQD × DRAG RACE</span><h2>{title.trim()||"Track Record"}</h2><p>{episodes.length} episodi · {cast.length} Queen</p></header><table><thead><tr><th>#</th><th>Queen</th><th>PPE</th>{episodes.map(ep=><th key={ep.number}>E{ep.number}</th>)}<th>Finale</th></tr></thead><tbody>{trackRecord.map((queen,index)=><tr key={queen.id}><td>{index+1}</td><td><span className="ss-track-record-queen"><img crossOrigin="anonymous" src={queen.image_url??("/api/drag-race/queen-image?id="+encodeURIComponent(queen.id))} alt={queen.name}/><strong>{queen.name}</strong></span></td><td>{queen.ppe===null?"—":Number(queen.ppe).toFixed(2)}</td>{episodes.map(ep=>{const placement=queen.results.find(result=>result.episode===ep.number)?.placement??"—";const color=scoringRules.find(rule=>rule.placement_key===placement)?.color;return <td key={ep.number} style={color?{backgroundColor:color,color:"#2d2035",fontWeight:900}:undefined}>{placement}</td>;})}<td style={{backgroundColor:queen.final_placement==="WINNER"?"#f4d477":queen.final_placement==="RUNNER_UP"?"#d9dce6":queen.final_placement==="THIRD"?"#d9a77f":queen.final_placement==="ELIMINATED"?"#f1e7ed":"#e9d8f0",fontWeight:950}}>{queen.final_placement}</td></tr>)}</tbody></table><footer>Per custodire la herstory.</footer></div></div><button className="ss-secondary" type="button" onClick={()=>window.location.reload()}>Nuova stagione</button></section>{showAbandonConfirm&&<div className="ss-modal-backdrop"><section className="ss-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="ss-abandon-title"><h2 id="ss-abandon-title">Abbandonare la stagione?</h2><p>La stagione verrà chiusa senza essere salvata nell&apos;archivio. I risultati e la Track Record non saranno creati.</p><div><button type="button" className="ss-secondary" onClick={()=>setShowAbandonConfirm(false)}>Continua la stagione</button><button type="button" className="ss-danger" onClick={()=>void abandonSeason()}>Abbandona senza salvare</button></div></section></div>}
   {notice&&<p className="ss-notice" role="status">{notice}</p>}</main>;}
 return <main className="ss-page drag-race-pop-season-sim">
  <Link className="drag-back" href="/drag-race"><ArrowLeft size={16}/> Drag Race</Link>
  <FranchiseBanner bannerId="drag-race-season-simulator" theme="drag" background="/images/banners/drag-race/dragrace_4.webp" title={<>Make <em>herstory.</em></>} description="Crea il cast, costruisci le relazioni e guida ogni episodio fino alla corona." characters={[{src:"/images/banners/drag-race/queens/maitetxu.webp"},{src:"/images/banners/drag-race/queens/flesh.webp"}]} />
  {savedSeasons.length>0&&stage==="setup"&&<section className="ss-saved-strip"><div><strong>Le tue stagioni</strong><small>Archivio personale · sola lettura</small></div><Link href="/drag-race/season-simulator/saved">Vedi archivio <ArrowRight size={15}/></Link></section>}
  {stage==="setup"&&<section className="ss-panel ss-setup-panel">
   <div className="ss-step-label">01 · SEASON CONFIGURATION</div>
   <div className="ss-setup-heading"><div><h2>Imposta la tua stagione</h2><p>Formato, premiere, ritorni e twist seguono le opzioni del simulatore di riferimento.</p></div></div>
   <div className="ss-grid ss-source-grid">
    <label>Numero Queen<select value={config.queenCount} onChange={e=>setSetting("queenCount",e.target.value)}><option value="8">8 Queen</option><option value="10">10 Queen</option><option value="12">12 Queen</option><option value="14">14 Queen</option><option value="16">16 Queen</option><option value="CUSTOM">Personalizzato</option></select></label>
    {config.queenCount==="CUSTOM"&&<label>Numero personalizzato<input type="number" min="4" max="32" value={config.customCount} onChange={e=>setSetting("customCount",e.target.value)}/></label>}
    <label>Premiere format<select value={config.premiereFormat} onChange={e=>setSetting("premiereFormat",e.target.value)}><option value="NORMAL">Normal Premiere</option><option value="NO_ELIMINATION">Normal Premiere · No Elimination</option><option value="SLAYERS">Normal Premiere · Slayers</option><option value="LATE_ENTRY">Normal Premiere · Late Entry</option><option value="DOUBLE">Double Premiere</option><option value="DOUBLE_NO_ELIMINATION">Double Premiere · No Elimination</option><option value="DOUBLE_TALENT_SHOW">Double Premiere · Talent Show</option><option value="DOUBLE_GIRL_GROUPS">Double Premiere · Girl Groups</option><option value="PORKCHOP">Porkchop Premiere</option><option value="RATE_A_QUEEN">Rate A Queen Premiere</option><option value="UK3">UK3 Premiere</option></select></label>
    <label>Returning format<select value={config.returningFormat} onChange={e=>setSetting("returningFormat",e.target.value)}><option value="NONE">None</option><option value="CHOOSE">Choose who returns</option><option value="RANDOM">Random queen returns</option><option value="READING_IF">Reading is Fundamental</option><option value="VOTE">Remaining queens vote</option><option value="CONJOINED_QUEENS">Conjoined Queens Makeover</option><option value="QUEENS_OF_COMEDY">Queens of Comedy</option><option value="REINAS_DE_LA_COMEDIA">Reinas de la Comedia</option><option value="KITTY_GIRL_GROUP">Kitty Girl Group</option><option value="ATTENTION_GIRL_GROUP">Attention Girl Group</option><option value="LIP_SYNC_SMACKDOWN">Lip-Sync Smackdown</option><option value="LALAPARUZA">LaLaPaRuZa</option><option value="RANDOM_RETURN">Random return format</option></select></label>
    <label>Season format<select value={config.seasonFormat} onChange={e=>setSetting("seasonFormat",e.target.value)}><option value="REGULAR">Regular</option><option value="THAILAND">Thailand&apos;s</option><option value="TEAMS">Teams</option><option value="LIPSYNC_FOR_YOUR_LEGACY">Lipsync For Your Legacy</option><option value="LIPSYNC_ASSASSIN">Lipsync Assassin</option><option value="ALL_WINNERS">All Winners</option></select></label>
    <label>Finale format<select value={config.finaleFormat} onChange={e=>setSetting("finaleFormat",e.target.value)}><option value="TOP5">Top 5</option><option value="TOP4">Top 4</option><option value="TOP3">Top 3</option><option value="TOP2">Top 2</option><option value="TEAMS">Teams Finale · Top 4 to Top 2</option><option value="LFTC">Lip-Sync For The Crown</option><option value="LFTF">Lip Sync for the Finale</option><option value="JURY">Jury Vote</option><option value="RANDOM">Random Finale</option></select></label>
   </div>
   <div className="ss-twist-heading"><div><span className="ss-step-label">TWISTS & RULES</span><h3>Personalizza il percorso</h3></div><small>Le combinazioni non supportate vengono segnalate prima di iniziare.</small></div>
   <div className="ss-twist-grid">
    <label className="ss-toggle"><input type="checkbox" checked={config.disableDouble} onChange={e=>setSetting("disableDouble",e.target.checked)}/><span><strong>Disable Double Shantays and Sashays</strong><small>Disattiva i doppi esiti dei lipsync</small></span></label>
    <label className="ss-toggle" title="La vincitrice viene calcolata combinando performance e runway, senza favoritismi."><input type="checkbox" checked={config.challengeRiggory} onChange={e=>setSetting("challengeRiggory",e.target.checked)}/><span><strong>Challenge Riggory</strong><small>Performance + runway determinano il risultato</small></span></label>
    <label className="ss-toggle" title="Il punteggio lipsync non viene modificato da favoritismi o unfavoritismi."><input type="checkbox" checked={config.lipsyncRiggory} onChange={e=>setSetting("lipsyncRiggory",e.target.checked)}/><span><strong>Lipsync Riggory</strong><small>Il lipsync dipende dalle statistiche lipsync</small></span></label>
    <label className="ss-toggle" data-disabled={config.goldenBeaver}><input type="checkbox" checked={config.immunity} disabled={config.goldenBeaver} onChange={e=>setSetting("immunity",e.target.checked)}/><span><strong>Immunity</strong><small>La top Queen può usare una potion per salvare una concorrente</small></span></label>
    <label className="ss-toggle" data-disabled={config.immunity}><input type="checkbox" checked={config.goldenBeaver} disabled={config.immunity} onChange={e=>setSetting("goldenBeaver",e.target.checked)}/><span><strong>Golden Beaver</strong><small>La vincitrice salva una Queen dalla bottom three</small></span></label>
    <label className="ss-toggle"><input type="checkbox" checked={config.fameGames} onChange={e=>setSetting("fameGames",e.target.checked)}/><span><strong>Fame Games</strong><small>Runway showcase e lipsync delle eliminate</small></span></label>
    <label className="ss-toggle"><input type="checkbox" checked={config.lalaparuzaSmackdown} onChange={e=>setSetting("lalaparuzaSmackdown",e.target.checked)}/><span><strong>LaLaPaRUZa Smackdown</strong><small>Special lipsync showdown a metà stagione</small></span></label>
    <label className="ss-toggle"><input type="checkbox" checked={config.slayOff} onChange={e=>setSetting("slayOff",e.target.checked)}/><span><strong>Slay Off Extravaganza</strong><small>Evento speciale a otto Queen</small></span></label>
    <label className="ss-toggle"><input type="checkbox" checked={config.reunionSmackdown} onChange={e=>setSetting("reunionSmackdown",e.target.checked)}/><span><strong>Reunion Smackdown</strong><small>Lipsync battle durante la reunion</small></span></label>
    <label className="ss-toggle ss-chocolate-toggle"><input type="checkbox" checked={config.chocolateBar} onChange={e=>setSetting("chocolateBar",e.target.checked)}/><span><strong>Chocolate Bar Twist</strong><small>Una Queen può trovare il Golden Ticket</small></span><span className="ss-chocolate-card-icon" aria-hidden="true">🍫</span> </label>
    {config.chocolateBar&&<label>Assegnazione Chocolate Bar<select value={config.chocolateMode} onChange={e=>setSetting("chocolateMode",e.target.value)}><option value="RANDOM">Random</option><option value="CHOOSABLE">Choosable</option></select></label>}
    <label className="ss-toggle"><input type="checkbox" checked={config.solidBackground} onChange={e=>setSetting("solidBackground",e.target.checked)}/><span><strong>Solid background</strong><small>Usa uno sfondo uniforme nelle scene</small></span></label>
   </div>
   <div className="ss-config-validation">{validateSeasonConfig(config,desired).length?validateSeasonConfig(config,desired).map(issue=><p className="ss-validation-error" key={issue.code}><AlertTriangle size={15}/>{issue.message}</p>):<p className="ss-validation-ok"><CheckCircle2 size={15}/>Configurazione compatibile · finale {config.finaleFormat==="RANDOM"?"casuale":config.finaleFormat}</p>}</div>
   <div className="ss-panel-actions"><button className="ss-primary" type="button" disabled={validateSeasonConfig(config,desired).length>0} onClick={()=>setStage("cast")}>Scegli il cast <ArrowRight size={16}/></button></div>
  </section>}
  {stage==="cast"&&<section className="ss-panel">
   <div className="ss-step-label">02 · CAST</div><h2>Chi entra nel Werk Room?</h2>
   <div className="ss-mode-tabs">{(["RANDOM","CUSTOM","BY_SEASON"] as const).map(mode=><button key={mode} className={castMode===mode?"is-active":""} onClick={()=>{setCastMode(mode);setCast([]);setCastSlots([]);setEditingCastSlot(null);setSelectedIds([]);}}>{mode==="RANDOM"?"Random":mode==="CUSTOM"?"Custom":"Da una stagione"}</button>)}</div>
   {castMode==="RANDOM"&&<><p>Estrazione da tutti i franchise selezionati, senza Queen duplicate.</p><FranchisePicker franchises={franchises} selected={selectedFranchises} onChange={setSelectedFranchises} mode="multiple"/><button className="ss-secondary" onClick={randomCast}><Shuffle size={15}/> Estrai {desired} Queen</button></>}
   {castMode==="CUSTOM"&&<><p>Seleziona Queen dal catalogo e aggiungi eventuali Queen custom. Il cast sarà bloccato quando inizierà la stagione.</p><input className="ss-search" value={queenSearch} onChange={e=>setQueenSearch(e.target.value)} placeholder="Cerca Queen o alias…"/><div className="ss-suggestions">{suggestions.map(q=><button key={q.id} onClick={()=>toggleQueen(q.id)}><QueenPhoto id={q.id} name={q.name} src={q.image_url} className="ss-queen-suggestion-image"/><span>{selectedIds.includes(q.id)?"✓ ":"＋ "}{q.name}</span></button>)}</div><div className="ss-custom-form"><input value={customName} onChange={e=>setCustomName(e.target.value)} placeholder="Nome Queen custom"/><input value={customImageUrl} onChange={e=>setCustomImageUrl(e.target.value)} placeholder="URL immagine (facoltativo)"/><div className="ss-custom-skills"><strong>Statistiche Queen · 0–15</strong><div>{SKILL_KEYS.map(skill=><label key={skill}>{({acting:"Acting",comedy:"Comedy",dance:"Dance",design:"Design",improv:"Improv",runway:"Runway",lipsync:"Lipsync"} as Record<string,string>)[skill]}<input type="number" min="0" max="15" value={customSkills[skill]} onChange={e=>setCustomSkills(old=>({...old,[skill]:Math.max(0,Math.min(15,Number(e.target.value)||0))}))}/></label>)}</div></div><label className="ss-upload"><Upload size={15}/> Carica immagine<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>void addCustomQueen(e.target.files?.[0])}/></label><button disabled={uploading} onClick={()=>void addCustomQueen()}>{uploading?<LoaderCircle size={15}/>:<Plus size={15}/>} Aggiungi Queen</button></div><p>{selectedIds.length}/{desired} selezionate</p></>}
   {castMode==="BY_SEASON"&&<><div className="ss-season-franchise"><FranchisePicker franchises={franchises} selected={selectedFranchises.slice(0,1)} onChange={next=>{setSelectedFranchises(next);setSeasonId("");}} mode="single"/></div><div className="ss-grid"><label>Stagione<select value={seasonId} onChange={e=>setSeasonId(e.target.value)}><option value="">Seleziona stagione</option>{seasons.filter(s=>s.franchise_code===selectedFranchises[0]).map(s=><option key={s.id} value={s.id}>{s.name} · {s.year??"Anno n/d"}</option>)}</select></label></div><p>Il cast importato da una stagione ufficiale non può essere modificato.</p></>}
   <div className="ss-cast-preview">{castMode==="RANDOM"?(castSlots.length?Array.from({length:desired},(_,slot)=>{const queen=castSlots[slot]??null;return queen?<div className="ss-queen-slot" key={"slot-"+slot} style={{position:"relative"}}>{renderQueen(queen,true)}<button type="button" aria-label={"Rimuovi "+queen.name} title={"Rimuovi "+queen.name} onClick={()=>removeCastQueen(slot)} style={{position:"absolute",top:5,right:5,width:28,height:28,borderRadius:"50%",border:"1px solid #e8dce6",background:"#fff",display:"grid",placeItems:"center",cursor:"pointer",zIndex:2}}><span aria-hidden="true">×</span></button></div>:<button type="button" key={"slot-"+slot} className="ss-queen-mini ss-queen-empty-slot" onClick={()=>{setEditingCastSlot(slot);setQueenSearch("");}} style={{minHeight:145,border:"1px dashed #d7c6d6",borderRadius:16,background:"#fffafd",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:8,cursor:"pointer"}}><span style={{fontSize:30,lineHeight:1}}>＋</span><strong>Inserisci una Queen</strong></button>; }):null): (castMode==="BY_SEASON"?seasonCast:[...queens.filter(q=>selectedIds.includes(q.id)),...customQueens.filter(q=>selectedIds.includes(q.id))]).map(q=>renderQueen(q,true))}</div>
   {castMode==="RANDOM"&&editingCastSlot!==null&&<div className="ss-custom-form" style={{marginTop:16,padding:16,borderRadius:16,background:"#fffafd",border:"1px solid #eaddea"}}><strong>Completa lo slot {editingCastSlot+1}</strong><input className="ss-search" value={queenSearch} onChange={event=>setQueenSearch(event.target.value)} placeholder="Cerca una Queen o un alias…"/><div className="ss-suggestions">{(queenSearch.trim()?pool.filter(q=>!castSlots.some(item=>item?.id===q.id)&&(q.name.toLowerCase().includes(queenSearch.toLowerCase())||(q.aliases??[]).some(alias=>alias.toLowerCase().includes(queenSearch.toLowerCase())))).slice(0,10):[]).map(q=><button type="button" key={q.id} onClick={()=>addQueenToCastSlot(editingCastSlot,q.id)}><QueenPhoto id={q.id} name={q.name} src={q.image_url} className="ss-queen-suggestion-image"/><span>{q.name}</span></button>)}</div><div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:10}}><button type="button" className="ss-secondary" onClick={()=>addRandomQueenToSlot(editingCastSlot)}><RefreshCw size={14}/> Sostituzione casuale</button><button type="button" className="ss-secondary" onClick={()=>{setEditingCastSlot(null);setQueenSearch("");}}>Annulla</button></div></div>}
    {config.chocolateBar&&config.chocolateMode==="CHOOSABLE"&&<label className="ss-full">Queen con Chocolate Bar<select value={config.chocolateQueenId} onChange={e=>setSetting("chocolateQueenId",e.target.value)}><option value="">Seleziona Queen del cast</option>{currentCast.map(q=><option key={q.id} value={q.id}>{q.name}</option>)}</select></label>}
   {castMode==="RANDOM"&&cast.length>0&&<p className="ss-readonly-note">Se vuoi cambiare una Queen, usa la × sulla sua card: lo slot resterà disponibile per una nuova scelta.</p>}
   {config.premiereFormat==="LATE_ENTRY"&&<label className="ss-chocolate-picker">Queen che entra dopo la premiere<select value={lateQueenId} onChange={e=>setLateQueenId(e.target.value)}><option value="">Seleziona la late entry</option>{currentCast.map(q=><option key={q.id} value={q.id}>{q.name}</option>)}</select></label>}{config.chocolateBar&&config.chocolateMode==="CHOOSABLE"&&<label className="ss-chocolate-picker">Queen che riceve la Chocolate Bar<select value={config.chocolateQueenId} onChange={e=>setSetting("chocolateQueenId",e.target.value)}><option value="">Seleziona una Queen</option>{currentCast.map(q=><option key={q.id} value={q.id}>{q.name}</option>)}</select></label>}<div className="ss-actions"><button className="ss-secondary" onClick={()=>setStage("setup")}>Indietro</button><button className="ss-primary" onClick={()=>void beginSeason()}>Continua <ArrowRight size={16}/></button></div>
  </section>}
  {stage==="episodes"&&<section className="ss-panel ss-episode-panel">
    <div className="ss-step-label">04 · EPISODIO {episodeNumber}</div><h2>{currentEpisode?.title??"La gara continua"}</h2>
    <div className="ss-live-stats"><span>{activeIds.length} Queen in gara</span><span>{eliminatedIds.length} eliminate</span><span>{episodes.length} episodi completati</span></div>
    {pendingPlatinumPlunger?<div className="ss-platinum-plunger"><div className="ss-step-label">ALL WINNERS · PLATINUM PLUNGER</div><h3>{queenMap.get(platinumPlungerHolders[0]??"")?.name??"La Queen"} ha raggiunto tre stars.</h3><p>Può rimuovere una star a un&apos;altra concorrente. Ogni Queen può usare il proprio Platinum Plunger una sola volta.</p><div>{cast.filter(q=>q.id!==platinumPlungerHolders[0]&&(starScores[q.id]??0)>0).map(q=><button type="button" key={q.id} onClick={()=>void choosePlatinumPlungerTarget(q.id)} disabled={busy}><QueenPhoto id={q.id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>{starScores[q.id]??0} stars</span></button>)}</div></div>:pendingPorkchop?<div className="ss-porkchop-event"><div className="ss-step-label">PREMIERE FORMAT · PORKCHOP</div><h3>The Porkchop Premiere lipsync tournament.</h3><p>Ogni sfida assegna una Queen al cast principale e una al Porkchop Lounge. Seleziona manualmente la vincitrice di ogni lipsync.</p><div className="ss-porkchop-pairs">{porkchopPairs.map((pair,index)=><article key={index}><span>LIPSYNC {index+1}</span><div>{pair.map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} className={porkchopSelections[index]===id?"is-selected":""} onClick={()=>setPorkchopSelections(old=>({...old,[index]:id}))}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><small>{resolveQueenSkills(q.name,q.skills,q.aliases).skills.lipsync}/15 LIPSYNC</small></button>:null;})}</div></article>)}</div><button type="button" className="ss-primary" disabled={porkchopPairs.some((pair,index)=>!porkchopSelections[index])} onClick={()=>void confirmPorkchopPremiere()}>Conferma i lipsync e inizia la premiere <ArrowRight size={15}/></button></div>:pendingFameGames?<div className="ss-fame-games-event"><div className="ss-step-label">SPECIAL EVENT · FAME GAMES</div><h3>The Fame Games runway showcase.</h3><p>Le Queen eliminate tornano in passerella. Il punteggio combina runway e lipsync: scegli la vincitrice dei Fame Games.</p><div className="ss-fame-games-grid">{[...eliminatedIds].sort((a,b)=>(fameScores[b]??0)-(fameScores[a]??0)).map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} onClick={()=>void confirmFameGamesWinner(id)}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>{Math.round(fameScores[id]??0)} FAME POINTS</span><small>Incorona Fame Games Winner</small></button>:null;})}</div></div>:pendingReturning?<div className="ss-returning-event"><div className="ss-step-label">SPECIAL EVENT · RETURNING QUEEN</div><h3>{pendingReturnReason==="LALAPARUZA_SMACKDOWN"?"LaLaPaRUZa Smackdown": "One Queen will return."}</h3>{pendingReturnReason==="LALAPARUZA_SMACKDOWN"&&<div className="ss-special-event-art ss-special-event-art-placeholder" aria-hidden="true">💄</div>}<p>Formato: <strong>{({CHOOSE:"Choose who returns",VOTE:"Remaining queens vote",READING_IF:"Reading is Fundamental",CONJOINED_QUEENS:"Conjoined Queens Makeover",QUEENS_OF_COMEDY:"Queens of Comedy",REINAS_DE_LA_COMEDIA:"Reinas de la Comedia",KITTY_GIRL_GROUP:"Kitty Girl Group",ATTENTION_GIRL_GROUP:"Attention Girl Group",LIP_SYNC_SMACKDOWN:"Lip-Sync Smackdown",LALAPARUZA:"LaLaPaRuZa"} as Record<string,string>)[resolvedReturningFormat??config.returningFormat]??(resolvedReturningFormat??config.returningFormat)}</strong>. Seleziona la Queen che rientra nella competizione.</p><div className="ss-returning-grid">{eliminatedIds.map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} className={returningQueenChoice===id?"is-selected":""} onClick={()=>setReturningQueenChoice(id)}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><small>{resolveQueenSkills(q.name,q.skills,q.aliases).skills.lipsync}/15 LIPSYNC</small></button>:null;})}</div><div className="ss-choice-actions"><button type="button" className="ss-primary" disabled={!returningQueenChoice||busy} onClick={()=>void confirmReturningQueen(returningQueenChoice)}>Return to the competition <ArrowRight size={15}/></button><button type="button" className="ss-secondary" onClick={()=>setReturningQueenChoice(pick(eliminatedIds)??"")}>Random selection</button></div></div>:!currentEpisode?<><button className="ss-primary" onClick={()=>void prepareEpisode()} disabled={busy||pendingReturning||pendingFameGames||pendingPorkchop||pendingPlatinumPlunger}>{busy?<LoaderCircle size={15}/>:<Shuffle size={15}/>} Genera episodio {episodeNumber}</button></>:<>
     <nav className="ss-episode-progress" aria-label="Fasi dell&apos;episodio">{["Narration","Mini","Maxi","Runway","Judging","Top Queens","Winner","Bottom","Ceremony"].map((label,index)=>({label,step:index===8?9:index})).filter(item=>item.label!=="Mini"||Boolean(currentEpisode.miniChallenge)).map(({label,step},index)=><span key={label} className={episodeStep===step?"is-active":episodeStep>step?"is-complete":""}>{index+1}. {label}</span>)}</nav>
     <section className="ss-episode-step" key={episodeStep} data-scene={episodeStep>=7?"stage":"werkroom"} data-solid={config.solidBackground?"true":"false"}>
      {episodeStep===0&&<div className="ss-week-story"><div className="ss-step-label">01 · WHAT HAPPENED BEHIND THE SCENES?</div><h3>{currentEpisode.title}</h3><p className="ss-story-text">{currentEpisode.narrative}</p>{relationships.length>0&&<div className="ss-relationship-panel"><div className="ss-step-label">UNTUCKED · RELATIONSHIP CHECK</div><h4>Tra alleanze, crush e vecchi rancori…</h4><div className="ss-relationship-list">{[...relationships].sort((a,b)=>b.strength-a.strength).slice(0,4).map(rel=><article key={rel.id}><div><strong>{queenMap.get(rel.a)?.name??"Queen"} <span>×</span> {queenMap.get(rel.b)?.name??"Queen"}</strong><small>{rel.type} · Intesa {rel.strength}%</small></div><p>{rel.history[rel.history.length-1]??relationshipStory(rel)}</p></article>)}</div></div>}</div>}
{episodeStep===1&&currentEpisode.miniChallenge&&<div><div className="ss-step-label">02 · MINI CHALLENGE</div><h3>{currentEpisode.miniChallenge??"No mini challenge this week."}</h3>{currentEpisode.miniChallenge&&<><p>Le Queen si sfidano in una prova rapida che mette in luce personalità, prontezza e ironia.</p>{currentEpisode.miniChallengeWinnerId&&<div className="ss-featured-queen"><QueenPhoto id={currentEpisode.miniChallengeWinnerId} name={queenMap.get(currentEpisode.miniChallengeWinnerId)?.name??"Queen"} src={queenMap.get(currentEpisode.miniChallengeWinnerId)?.image_url??null}/><strong>{queenMap.get(currentEpisode.miniChallengeWinnerId)?.name}</strong><span>MINI CHALLENGE WINNER</span></div>}<div className="ss-reward-card ss-reward-card-centered"><span>THE PRIZE</span><strong>{currentEpisode.miniReward??"Un vantaggio speciale per la prossima prova."}</strong></div></>}</div>}
{episodeStep===2&&<div><div className="ss-step-label">03 · MAIN CHALLENGE</div><h3>{currentEpisode.challenge}</h3><p>{challengeDescription(currentEpisode.challenge)}</p><div className="ss-maxi-performance"><span className="ss-step-label">THE GOOD, THE BAD & THE DRAG</span>{[...activeIds].sort((a,b)=>(currentEpisode.challengeScores?.[a]??999)-(currentEpisode.challengeScores?.[b]??999)).slice(0,3).map((id,index)=>{const q=queenMap.get(id);return q?<article key={id} className="is-thriving"><b>{index===0?"THE STANDOUT":"IN THE SPOTLIGHT"}</b><strong>{q.name}</strong><p>{index===0?"Ha capito perfettamente la consegna e si prende la scena: le altre possono solo prendere appunti.":"Una prova solida, con personalità e momenti che funzionano. Sta costruendo una bella settimana."}</p></article>:null;})}{[...activeIds].sort((a,b)=>(currentEpisode.challengeScores?.[b]??0)-(currentEpisode.challengeScores?.[a]??0)).filter(id=>!([...activeIds].sort((a,b)=>(currentEpisode.challengeScores?.[a]??999)-(currentEpisode.challengeScores?.[b]??999)).slice(0,3)).includes(id)).slice(0,2).map((id,index)=>{const q=queenMap.get(id);return q?<article key={id} className="is-flopping"><b>{index===0?"NEEDS A MIRACLE":"A LITTLE LOST"}</b><strong>{q.name}</strong><p>{index===0?"La prova le è sfuggita di mano: il brief era chiaro, il risultato decisamente meno.":"Qualche buona intenzione, ma il risultato non è ancora all’altezza. Serve una sterzata."}</p></article>:null;})}</div>{currentEpisode.specialEvent&&<div className="ss-special-event-banner"><span className="ss-special-event-banner-icon" aria-hidden="true">{currentEpisode.specialEvent==="SLAY_OFF"?"⚡":"💄"}</span><div><strong>{currentEpisode.specialEvent==="SLAY_OFF"?"Slay Off Extravaganza":currentEpisode.specialEvent==="LATE_ENTRY"?"Late Entry":currentEpisode.specialEvent.replaceAll("_"," ")}</strong><span>{currentEpisode.specialEvent==="SLAY_OFF"?"Eight queens. One lipsync tournament. No elimination this week.":currentEpisode.specialEvent==="LATE_ENTRY"?`${queenMap.get(lateQueenId)?.name??"A new Queen"} enters the competition.`:"Special premiere format · source rules"}</span></div></div>}</div>}
{episodeStep===3&&<div><div className="ss-step-label">04 · RUNWAY</div><h3>Category is: runway.</h3><p>La passerella, dalla più convincente alla meno riuscita. La classifica tiene conto della valutazione runway, non del valore statistico della Queen.</p><div className="ss-runway-ranking">{[...activeIds].sort((a,b)=>(currentEpisode.runwayScores?.[a]??999)-(currentEpisode.runwayScores?.[b]??999)).map((id,index)=>{const q=queenMap.get(id);if(!q)return null;return <article key={id} className={index===0?"is-first":index===activeIds.length-1?"is-last":""}><span className="ss-runway-rank">{index+1}</span><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><small>{index===0?"BEST IN RUNWAY":index===activeIds.length-1?"LEAST IMPRESSIVE":"RUNWAY LOOK"}</small></article>;})}</div></div>}
{episodeStep===4&&<div><div className="ss-step-label">05 · JUDGING</div><h3>The judges are deliberating…</h3><p>Le Queen SAFE vengono annunciate per prime.</p><div className="ss-judging ss-safe-reveal">{activeIds.filter(id=>currentEpisode.placements[id]==="SAFE").map(id=>{const q=queenMap.get(id);return q?<article key={id} className="ss-queen-reveal-card"><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>SAFE</span></article>:null;})}</div></div>}
{episodeStep===5&&<div><div className="ss-step-label">06 · TOP QUEENS</div><h3>The top queens of the week.</h3><div className="ss-top-reveal">{[currentEpisode.challengeWinnerId,...activeIds.filter(id=>currentEpisode.placements[id]==="HIGH")].filter((id,index,list)=>Boolean(id)&&list.indexOf(id)===index).slice(0,3).map(id=>{const q=queenMap.get(id);return q?<article key={id} className="ss-queen-reveal-card"><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>HIGH</span></article>:null;})}</div></div>}{episodeStep===6&&<div><div className="ss-step-label">07 · CHALLENGE WINNER</div><h3>The winner of the week is…</h3><div className="ss-top-reveal">{[currentEpisode.challengeWinnerId,...activeIds.filter(id=>currentEpisode.placements[id]==="HIGH")].filter((id,index,list)=>Boolean(id)&&list.indexOf(id)===index).slice(0,3).map(id=>{const q=queenMap.get(id);const isWinner=id===currentEpisode.challengeWinnerId;return q?<article key={id} className={"ss-queen-reveal-card"+(isWinner?" is-winner":"")}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>{isWinner?"WINNER":"HIGH"}</span>{topWinnerManualPick&&<button type="button" className="ss-secondary" onClick={()=>chooseTopWinner(id)}>{isWinner?"Conferma WINNER":"Scegli WINNER"}</button>}</article>:null;})}</div><div className="ss-choice-actions"><button type="button" className="ss-secondary" onClick={chooseRandomTopWinner}>Winner casuale</button><button type="button" className="ss-secondary" onClick={()=>setTopWinnerManualPick(v=>!v)}>{topWinnerManualPick?"Annulla scelta":"Pick manuale"}</button></div></div>}
{episodeStep===7&&<div><div className="ss-step-label">08 · {currentEpisode.saveAvailable?"BOTTOM THREE":"BOTTOM TWO"}</div><h3>{currentEpisode.saveAvailable?"Who will be saved from the bottom?":"The queens in danger."}</h3>{currentEpisode.outcome==="NO_ELIMINATION"?<p>Nessuna bottom questa settimana: la premiere prosegue senza eliminazioni.</p>:<><div className="ss-bottom-three">{currentEpisode.bottomIds.map(id=>{const q=queenMap.get(id);return q?<article key={id} className={currentEpisode.savedQueenId===id?"is-saved":""}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>{currentEpisode.placements[id]==="LOW"?"LOW":"BOTTOM TWO"}</span>{currentEpisode.saveAvailable&&<button type="button" className={currentEpisode.savedQueenId===id?"is-selected":""} onClick={()=>chooseSavedQueen(id)}>{currentEpisode.savedQueenId===id?"SAVED":"Save this Queen"}</button>}</article>:null;})}</div>{currentEpisode.saveAvailable&&<p className="ss-save-instruction">{currentEpisode.saveType==="GOLDEN_BEAVER"?"Golden Beaver: la vincitrice salva una delle tre Queen.":"Immunity: la top Queen può usare la potion per salvare una concorrente."}</p>}{currentEpisode.savedQueenId&&<p className="ss-lipsync-ready">{queenMap.get(currentEpisode.savedQueenId)?.name} è stata salvata. Le altre due Queen si sfideranno nel lipsync.</p>}{!currentEpisode.saveAvailable&&<p>Non è attivo un twist di salvataggio: le ultime due Queen andranno al lipsync.</p>}</>}</div>}
{episodeStep===7&&<div><div className="ss-step-label">{config.seasonFormat==="LIPSYNC_ASSASSIN"?"LIPSYNC ASSASSIN":"LIPSYNC PERFORMANCE"}</div>{config.seasonFormat==="LIPSYNC_ASSASSIN"?<><h3>The Lipsync Assassin has spoken.</h3><div className="ss-assassin-result"><strong>{currentEpisode.assassinWon?"The assassin wins the lipsync.":"The challenge winner defeats the assassin."}</strong><p>{currentEpisode.assassinWon?"The assassin wins the lipsync; the bottom queens decide who leaves the competition.":"The challenge winner wins the cash tip and chooses which bottom queen is eliminated."}</p></div><div className="ss-elimination-picks">{currentEpisode.bottomIds.filter(id=>id!==currentEpisode.savedQueenId).map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} className={legacyEliminationId===id?"is-selected":""} onClick={()=>chooseLegacyElimination(id)}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>{legacyEliminationId===id?"Selected for elimination":"Choose to eliminate"}</span></button>:null;})}</div></>:currentEpisode.outcome==="NO_ELIMINATION"?<><h3>{currentEpisode.specialEvent==="SLAY_OFF"?"The Slay Off tournament": "Top 2 · Lipsync for the win"}</h3><p>Nessuna eliminazione questa settimana. Le prime due Queen si sfidano per conquistare la vittoria della challenge.</p>{currentEpisode.song&&<div className="ss-song-card"><img src={currentEpisode.song.artwork_url??""} alt={currentEpisode.song.song_title}/><div><span>THE LIPSYNC SONG</span><strong>{currentEpisode.song.song_title}</strong><small>{currentEpisode.song.song_artist}</small></div></div>}<audio ref={episodeAudioRef} className="ss-audio" preload="none" src={currentEpisode.song?.preview_url??undefined}/><div className={"ss-lipsync-performance"+(lipsyncStarted?" is-playing":"")}>{(currentEpisode.challengeWinnerIds??[]).slice(0,2).map(id=>{const q=queenMap.get(id);return q?<article key={id} className={currentEpisode.lipsyncWinnerId===id?"is-selected":""} role={eliminationChoiceMode==="MANUAL"?"button":undefined} aria-pressed={currentEpisode.lipsyncWinnerId===id} onClick={()=>{if(lipsyncReady&&eliminationChoiceMode==="MANUAL")chooseEpisodeElimination(id);}}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><small>LIPSYNC {resolveQueenSkills(q.name,q.skills,q.aliases).skills.lipsync}/15</small></article>:null;})}</div>{!lipsyncStarted?<div className="ss-choice-actions"><button type="button" className="ss-primary" onClick={startLipsync} disabled={busy}>Avvia lipsync</button></div>:<>{!lipsyncReady&&<p>Le Queen stanno performando. Random e Pick si attivano al termine della preview.</p>}<div className="ss-choice-actions ss-lipsync-controls"><button type="button" className="ss-secondary" disabled={!lipsyncReady||lipsyncRandomizing} onClick={chooseRandomEpisodeElimination}>{lipsyncRandomizing?"Estrazione in corso…":"Random"}</button><button type="button" className="ss-secondary" disabled={!lipsyncReady} onClick={()=>setEliminationChoiceMode("MANUAL")}>Pick</button></div></>}</>:<><h3>The time has come to lipsync.</h3>{currentEpisode.song&&<div className="ss-song-card"><img src={currentEpisode.song.artwork_url??""} alt={currentEpisode.song.song_title}/><div><span>THE LIPSYNC SONG</span><strong>{currentEpisode.song.song_title}</strong><small>{currentEpisode.song.song_artist}</small></div></div>}<audio ref={episodeAudioRef} className="ss-audio" preload="none" src={currentEpisode.song?.preview_url??undefined}/><div className={"ss-lipsync-performance"+(lipsyncStarted?" is-playing":"")}>{(config.seasonFormat==="LIPSYNC_FOR_YOUR_LEGACY"?(currentEpisode.challengeWinnerIds??[]).slice(0,2):currentEpisode.bottomIds.filter(id=>id!==currentEpisode.savedQueenId).slice(0,config.seasonFormat==="TEAMS"?currentEpisode.bottomIds.length:currentEpisode.specialEvent==="UK3"?3:2)).map(id=>{const q=queenMap.get(id);return q?<article key={id} className={currentEpisode.lipsyncWinnerId===id?"is-selected":""} role={eliminationChoiceMode==="MANUAL"?"button":undefined} aria-pressed={currentEpisode.lipsyncWinnerId===id} onClick={()=>{if(lipsyncReady&&eliminationChoiceMode==="MANUAL")chooseEpisodeElimination(id);}}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><small>LIPSYNC {resolveQueenSkills(q.name,q.skills,q.aliases).skills.lipsync}/15</small></article>:null;})}</div>{!lipsyncStarted?<div className="ss-choice-actions"><button type="button" className="ss-primary" onClick={startLipsync} disabled={busy||!currentEpisode.song?.preview_url}>Avvia lipsync</button><button type="button" className="ss-secondary" onClick={()=>{setLipsyncStarted(true);setLipsyncReady(true);}}>Procedi senza anteprima</button></div>:<>{!lipsyncReady&&<p>Le Queen stanno performando. Dopo due secondi potrai scegliere la vincitrice.</p>}<div className="ss-choice-actions"><button type="button" className="ss-secondary" disabled={!lipsyncReady||lipsyncRandomizing} onClick={chooseRandomEpisodeElimination}>{lipsyncRandomizing?"Estrazione in corso…":"Random"}</button><button type="button" className="ss-secondary" disabled={!lipsyncReady} onClick={()=>setEliminationChoiceMode("MANUAL")}>Pick</button></div></>}</>}</div>}
{episodeStep===7&&config.seasonFormat==="LIPSYNC_FOR_YOUR_LEGACY"&&currentEpisode.lipsyncWinnerId&&<div className="ss-legacy-elimination"><div className="ss-step-label">LEGACY DECISION</div><h3>{queenMap.get(currentEpisode.challengeWinnerId)?.name??"La vincitrice"} ha il potere di eliminazione.</h3><p>Seleziona una delle Queen in bottom two da eliminare. La scelta della vincitrice del challenge prevale sul risultato del lipsync for your life.</p><div className="ss-elimination-picks">{currentEpisode.bottomIds.filter(id=>id!==currentEpisode.savedQueenId).map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} className={legacyEliminationId===id?"is-selected":""} onClick={()=>chooseLegacyElimination(id)}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>{legacyEliminationId===id?"Selected for elimination":"Choose to eliminate"}</span></button>:null;})}</div></div>}{episodeStep===9&&<div><div className="ss-step-label">10 · SHANTAY / SASHAY</div><div className="ss-ceremony"><div className="ss-confetti" aria-hidden="true">{Array.from({length:18},(_,index)=><i key={index}/>)}</div><Crown size={34}/><h3>{config.seasonFormat==="LIPSYNC_ASSASSIN"?(currentEpisode.assassinWon?"The assassin wins the lipsync.":"The challenge winner wins the lipsync."):currentEpisode.outcome==="DOUBLE_SHANTAY"?"Double Shantay!":currentEpisode.outcome==="DOUBLE_SASHAY"?"Double Sashay!":currentEpisode.outcome==="NO_ELIMINATION"?"No one goes home.":"Shantay, you stay."}</h3>{(currentEpisode.lipsyncWinnerIds?.length?currentEpisode.lipsyncWinnerIds:currentEpisode.lipsyncWinnerId?[currentEpisode.lipsyncWinnerId]:[]).map(id=><article className="is-shantay" key={id}><div className="ss-shantay-photo"><QueenPhoto id={id} name={queenMap.get(id)?.name??"Queen"} src={queenMap.get(id)?.image_url??null}/></div><div className="ss-shantay-copy"><span>THE QUEEN STAYS</span><strong>{queenMap.get(id)?.name}</strong><small>SHANTAY, YOU STAY</small></div></article>)}{currentEpisode.eliminatedIds.map(id=><div className="ss-ceremony-eliminated" key={id}><QueenPhoto id={id} name={queenMap.get(id)?.name??"Queen"} src={queenMap.get(id)?.image_url??null}/><strong>{queenMap.get(id)?.name}</strong><span>SASHAY AWAY</span></div>)}{currentEpisode.chocolateReveal&&<div className="ss-chocolate-reveal"><div className="ss-chocolate-reveal-art" aria-hidden="true">{currentEpisode.chocolateReveal==="TICKET"?"🎟️":"🍫"}</div><p>{currentEpisode.chocolateReveal==="TICKET"?`The Chocolate Bar had a Golden Ticket. ${queenMap.get(config.chocolateQueenId)?.name??"The Queen"} stays in the competition.`:"The Chocolate Bar had no Golden Ticket. The elimination stands."}</p></div>}</div><button type="button" className="ss-primary" onClick={()=>void completeEpisode()} disabled={busy||(config.seasonFormat==="LIPSYNC_FOR_YOUR_LEGACY"&&!legacyEliminationId)}>{busy?<LoaderCircle size={15}/>:<ArrowRight size={15}/>} Conferma episodio e continua</button></div>}</section>
     <div className="ss-actions"><button className="ss-secondary" type="button" onClick={()=>{episodeAudioRef.current?.pause();if(lipsyncTimerRef.current!==null)window.clearTimeout(lipsyncTimerRef.current);if(episodeStep===7){setLipsyncStarted(false);setLipsyncReady(false);setEliminationChoiceMode("NONE");}if(episodeStep===0){setCurrentEpisode(null);}else{setEpisodeStep(step=>Math.max(0,step-1));}}}>{episodeStep===0?"Annulla episodio":"Indietro"}</button>{episodeStep<9?<button className="ss-primary" type="button" disabled={(episodeStep===7&&currentEpisode.saveAvailable&&!currentEpisode.savedQueenId)||(episodeStep===7&&config.seasonFormat!=="LIPSYNC_ASSASSIN"&&!currentEpisode.lipsyncWinnerId)||(episodeStep===7&&["LIPSYNC_FOR_YOUR_LEGACY","LIPSYNC_ASSASSIN"].includes(config.seasonFormat)&&!legacyEliminationId)} onClick={advanceEpisodeStep}>Avanti <ArrowRight size={16}/></button>:<button className="ss-primary" type="button" onClick={()=>void completeEpisode()}><Check size={15}/> Conferma episodio</button>}</div>
    </>}
    {pendingReturning&&<div className="ss-returning ss-returning-event"><span className="ss-step-label">SPECIAL EVENT · RETURNING QUEEN</span><strong>{resolvedReturningFormat??config.returningFormat} · Una Queen torna in gara</strong><p>Il formato di rientro è stato attivato. Seleziona la Queen che conquista il ritorno tra le concorrenti eliminate.</p><div className="ss-returning-options">{eliminatedIds.map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} className={returningQueenChoice===id?"is-selected":""} onClick={()=>setReturningQueenChoice(id)}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>Seleziona per il ritorno</span></button>:null;})}</div><button className="ss-primary" type="button" disabled={!returningQueenChoice} onClick={()=>void confirmReturningQueen(returningQueenChoice)}>Conferma rientro</button></div>}
    <div className="ss-eliminated"><strong>Queen eliminate · dalla prima all&apos;ultima</strong>{eliminatedIds.map(id=><span key={id}>{queenMap.get(id)?.name}</span>)}</div>
    <div className="ss-actions"><button className="ss-danger ss-abandon-button" type="button" onClick={()=>setShowAbandonConfirm(true)}>Abbandona senza salvare</button></div>
   </section>}{stage==="finale"&&<section className="ss-panel ss-finale-panel">
    <div className="ss-step-label">05 · GRAN FINALE</div><h2>The Grand Finale</h2>{pendingPlatinumPlunger&&<div className="ss-platinum-plunger"><div className="ss-step-label">ALL WINNERS · PLATINUM PLUNGER</div><h3>{queenMap.get(platinumPlungerHolders[0]??"")?.name??"La Queen"} ha raggiunto tre stars.</h3><p>Usa il Platinum Plunger per rimuovere una star da un&apos;altra concorrente.</p><div>{cast.filter(q=>q.id!==platinumPlungerHolders[0]&&(starScores[q.id]??0)>0).map(q=><button type="button" key={q.id} onClick={()=>void choosePlatinumPlungerTarget(q.id)} disabled={busy}><QueenPhoto id={q.id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>{starScores[q.id]??0} stars</span></button>)}</div></div>}{finaleIsBracket&&<p className="ss-final-round-label">{finaleRound==="SEMIFINALS"?`SEMIFINAL ${finalePairIndex+1} OF 2`:"THE FINAL LIP SYNC"}</p>}<p>Formato stagione: <strong>{({TOP2:"Top 2",TOP3:"Top 3",TOP4:"Top 4",TOP5:"Top 5",TEAMS:"Teams Finale · Top 4 to Top 2",LFTC:"Lip-Sync For The Crown",LFTF:"Lip Sync for the Finale",JURY:"Jury Vote",RANDOM:"Random Finale"} as Record<string,string>)[resolvedFinaleFormat??config.finaleFormat]??(resolvedFinaleFormat??config.finaleFormat)}</strong>.</p>
    {config.fameGames&&Object.keys(fameScores).length>0&&<div className="ss-fame-games"><div className="ss-step-label">FAME GAMES · FAN FAVOURITE</div><h3>La competizione continua anche fuori dalla main stage.</h3><div>{Object.entries(fameScores).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([id,score],index)=>{const q=queenMap.get(id);return q?<article key={id}><span>#{index+1}</span><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><small>{score} Fame Points</small></article>:null;})}</div></div>}<div className="ss-finalists">{config.seasonFormat==="TEAMS"&&<div className="ss-team-finalists">{(episodes[episodes.length-1]?.teamGroups??[]).filter(team=>team.some(id=>finalists.includes(id))).map((team,index)=><div key={index}><strong>TEAM {index+1}</strong>{team.filter(id=>finalists.includes(id)).map(id=>renderQueen(queenMap.get(id)!))}</div>)}</div>}{finaleDisplayIds.map(id=>{const q=queenMap.get(id);return q?<article key={id} className="ss-finalist-card">{q.image_url?<img src={q.image_url} alt={q.name}/>:<span>{q.name.slice(0,1)}</span>}<strong>{q.name}</strong></article>:null;})}</div>
    {resolvedFinaleFormat==="JURY"?<div className="ss-jury-vote-card"><div><span>THE JURY HAS SPOKEN</span><strong>{eliminatedIds.length} Queen al voto</strong><small>Le Queen eliminate assegnano un voto alle finaliste: il track record contribuisce al peso del voto.</small></div><div className="ss-jury-votes">{finalists.map(id=>{const q=queenMap.get(id);return q?<article key={id}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><b>{juryVotes[id]??0} voti</b></article>:null;})}</div>{juryTopTwo.length>0&&<p>Accedono al lipsync finale: <strong>{juryTopTwo.map(id=>queenMap.get(id)?.name).join(" · ")}</strong></p>}</div>:finaleSongDetails?<div className="ss-song-card ss-crown-song"><img src={finaleSongDetails.artwork_url??""} alt={finaleSongDetails.song_title}/><div><span>GRAND FINALE · LIPSYNC</span><strong>{finaleSongDetails.song_title}</strong><small>{finaleSongDetails.song_artist}</small>{finaleSongDetails.apple_music_url&&<a href={finaleSongDetails.apple_music_url} target="_blank" rel="noreferrer">Apri su Apple Music</a>}</div></div>:<div className="ss-song-card ss-song-missing"><Music2 size={28}/><div><strong>Brano finale non disponibile</strong><small>Carica un brano verificato dal catalogo Wikipedia / Apple Music.</small></div><button type="button" className="ss-secondary" disabled={busy} onClick={()=>void retryFinaleSong()}>Cerca brano</button></div>}
    {resolvedFinaleFormat!=="JURY"&&<audio ref={finaleAudioRef} className="ss-audio" preload="none" src={finaleSongDetails?.preview_url??undefined} />}
    {!finaleLipsyncStarted?<div className="ss-choice-actions"><button type="button" className="ss-primary" disabled={busy} onClick={()=>startFinale()}>{resolvedFinaleFormat==="JURY"?"Apri il voto della giuria":"Avvia finale"}</button>{resolvedFinaleFormat!=="JURY"&&<button type="button" className="ss-secondary" disabled={busy} onClick={()=>startFinale(true)}>Procedi senza anteprima</button>}</div>:!finaleLipsyncReady?<div className="ss-lipsync-performance is-playing">{finalists.map(id=>{const q=queenMap.get(id);return q?<article key={id}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong></article>:null;})}<p>Le finaliste si stanno esibendo per la corona…</p><div className="ss-choice-actions"><button type="button" className="ss-secondary" disabled={!finaleLipsyncReady} onClick={()=>chooseFinaleWinner(pick(finalists)??"")}>Casuale</button><button type="button" className="ss-secondary" disabled={!finaleLipsyncReady} onClick={()=>setFinaleManualPick(true)}>Pick manuale</button></div>{finaleManualPick&&finaleLipsyncReady&&<div className="ss-elimination-picks">{(resolvedFinaleFormat==="JURY"?juryTopTwo:finalists).map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} onClick={()=>chooseFinaleWinner(id)}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong></button>:null;})}</div>}</div>:!winnerId?<><p className="ss-lipsync-ready">The final performance is over. Choose your winner.</p><div className="ss-choice-actions"><button type="button" className="ss-secondary" onClick={()=>chooseFinaleWinner(pick(finalists)??"")}>Casuale</button><button type="button" className="ss-secondary" onClick={()=>setFinaleManualPick(true)}>Pick manuale</button></div>{finaleManualPick&&<div className="ss-elimination-picks">{(resolvedFinaleFormat==="JURY"?juryTopTwo:finalists).map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} onClick={()=>chooseFinaleWinner(id)}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><small>Choose the crown</small></button>:null;})}</div>}</>:<div className="ss-crown-reveal"><div className="ss-confetti" aria-hidden="true">{Array.from({length:28},(_,index)=><i key={index}/>)}</div><Crown size={42}/><span>CONDRAGULATIONS!</span><h3>{queenMap.get(winnerId)?.name}</h3>{queenMap.get(winnerId)?.image_url&&<img src={queenMap.get(winnerId)?.image_url??""} alt={queenMap.get(winnerId)?.name??"Winner"}/>}<p>THE WINNER OF THIS SEASON IS…</p></div>}
    <label className="ss-full">Titolo stagione<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Es. RuPaul's Drag Race · Season 1"/></label>
    <div className="ss-actions"><button className="ss-secondary" onClick={()=>{finaleAudioRef.current?.pause();if(finaleTimerRef.current!==null)window.clearTimeout(finaleTimerRef.current);setStage("episodes");}}>Torna agli episodi</button><button className="ss-primary" disabled={!winnerId||!finaleLipsyncReady||busy} onClick={()=>void saveSeason()}>{busy?<LoaderCircle size={15}/>:<Save size={15}/>} Salva stagione</button></div>
    <p className="ss-readonly-note">Il salvataggio è manuale. Dopo il salvataggio la stagione sarà consultabile in sola lettura e non potrà essere ripresa.</p>
   </section>}{stage==="reunion"&&<section className="ss-panel ss-reunion-panel"><div className="ss-step-label">SPECIAL EVENT · REUNION SMACKDOWN</div><h2>The Reunion.</h2><p>Tutte le Queen eliminate tornano sul palco per il Lip Sync Smackdown. Seleziona chi conquista il titolo di <strong>Queen of She Done Already Done Had Herses</strong>.</p><div className="ss-reunion-art ss-reunion-art-placeholder" aria-hidden="true">⚡</div><div className="ss-reunion-grid">{eliminatedIds.map(id=>{const q=queenMap.get(id);return q?<button type="button" key={id} onClick={()=>void confirmReunionWinner(id)} disabled={busy}><QueenPhoto id={id} name={q.name} src={q.image_url}/><strong>{q.name}</strong><span>Choose reunion winner</span></button>:null;})}</div><p className="ss-readonly-note">La scelta viene salvata insieme alla stagione e non modifica la vincitrice della competizione principale.</p></section>}{notice&&<p className="ss-notice" role="status">{notice}</p>}
 </main>;
}
