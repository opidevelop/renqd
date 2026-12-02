export type NarrativePlacement = "WIN" | "HIGH" | "SAFE" | "LOW" | "BTM2" | "ELIM" | string;
type Skill = "acting" | "comedy" | "dance" | "design" | "improv" | "runway" | "lipsync";
type Voice = "comic" | "fashion" | "performer" | "strategist";
type StoryState = "FIRST" | "WIN" | "HIGH" | "LOW" | "BTM2" | "SAFE" | "ELIM";

export interface NarrativeQueen { id: string; name: string; skills?: Partial<Record<Skill, number>>; }
export interface NarrativeConfessional { queenId: string; queenName: string; quote: string; }
export interface NarrativeEpisode {
  number: number; challenge: string; judgeFormat?: string; placements: Record<string, NarrativePlacement>;
  challengeWinnerId?: string | null; challengeWinnerIds?: string[]; miniChallengeWinnerId?: string | null;
  miniReward?: string | null; bottomIds?: string[]; savedQueenId?: string | null; lipsyncWinnerId?: string | null;
  eliminatedIds?: string[]; outcome?: string; returningQueenId?: string | null; confessionals?: NarrativeConfessional[]; dynamics?: NarrativeDynamic[];
}
export interface NarrativeRelationship { id: string; a: string; b: string; type: string; strength: number; history: string[]; }
export interface NarrativeDynamic { id: string; title: string; text: string; kind: "queen" | "relationship"; }
export interface EpisodeNarrativeSections {
  opening: string; recap: string | null; dynamics: NarrativeDynamic[];
  confessionals: NarrativeConfessional[]; challengeIntro: string; miniChallengeIntro: string | null; fullText: string;
}
export interface BuildEpisodeNarrativeInput {
  episodeNumber: number; challenge: string; activeQueenIds: string[]; queens: NarrativeQueen[];
  previousEpisodes: NarrativeEpisode[]; relationships: NarrativeRelationship[];
  miniChallenge?: string | null; miniChallengeWinnerId?: string | null; miniReward?: string | null;
  seed?: string; rng?: () => number;
}

const OPENERS = {
  first: [
    "Il Werk Room si accende per la prima volta: ogni Queen prende le misure alle rivali e cerca di capire chi potrebbe diventare un'alleata.",
    "La competizione comincia tra sguardi curiosi, prime impressioni e personalità che non hanno alcuna intenzione di passare inosservate.",
    "Nuova stagione, nuove ambizioni. Ogni scelta, look e performance può diventare il primo capitolo di una storia."
  ],
  next: [
    "Una nuova settimana comincia, ma il Werk Room non ha dimenticato ciò che è successo sul palco.",
    "Le Queen tornano in Werk Room con equilibri diversi: c'è chi vuole confermarsi e chi deve cambiare traiettoria.",
    "La gara entra in una nuova fase: le impressioni iniziali lasciano spazio ai risultati e alla capacità di reagire.",
    "Tra soddisfazioni, dubbi e strategie, il cast si prepara a una prova che può rimettere in discussione le gerarchie."
  ]
};

const CHALLENGE_COPY: Record<string,string> = {
  "Acting":"Le Queen devono dare vita a una scena, tenendo insieme interpretazione, tempi comici, presenza scenica e lavoro di squadra.",
  "Advert":"La sfida è vendere un'idea: servono un concept riconoscibile, una presentazione convincente e una personalità impossibile da ignorare.",
  "Attention Girl Group":"Le concorrenti devono trasformare una performance di gruppo in un momento pop, coordinando ritmo, presenza e identità.",
  "Ball":"Silhouette, costruzione e capacità di raccontare una storia attraverso più look diventano il banco di prova creativo.",
  "Choreo":"Coreografia, memoria e precisione si incontrano in una prova in cui energia e controllo devono funzionare insieme.",
  "Conjoined Makeover":"Le Queen devono costruire un'identità visiva condivisa, coordinando trasformazione, dettagli e armonia dei look.",
  "Dance":"Il palco richiede ritmo, tecnica e presenza: non basta eseguire i passi, bisogna trasformarli in una performance riconoscibile.",
  "Design":"Materiali e idee diventano un look originale: tecnica, visione e personalità devono arrivare fino alla passerella.",
  "Girl Group":"Le concorrenti devono creare strofe, coreografie e armonie, poi presentarsi sul palco come un gruppo pop credibile.",
  "Improv":"Nessun copione offre una rete di sicurezza: le Queen devono ascoltare, reagire e trasformare ogni imprevisto in spettacolo.",
  "Kitty Girl Group":"La prova mette insieme performance, identità di gruppo e capacità di conquistare il palco con un numero pop.",
  "Make Over":"La trasformazione deve raccontare un legame attraverso styling, somiglianza e cura dei dettagli.",
  "Makeover":"La trasformazione deve raccontare un legame attraverso styling, somiglianza e cura dei dettagli.",
  "Music Video":"Ogni concorrente deve lasciare il segno davanti alla telecamera, unendo ritmo, interpretazione e presenza visiva.",
  "Political Debate":"Prontezza, ironia e capacità di sostenere un punto di vista saranno decisive in un confronto senza copione.",
  "Queens of Comedy":"La comicità deve funzionare in gruppo: scrittura, tempi e personalità devono trovare un equilibrio sul palco.",
  "Reinas de la Comedia":"La comicità deve funzionare in gruppo: scrittura, tempi e personalità devono trovare un equilibrio sul palco.",
  "Roast":"È il momento delle letture senza filtri: battute precise, tempi perfetti e una buona dose di coraggio.",
  "RuMix":"Le Queen devono contribuire a un numero musicale collettivo, trovando il proprio spazio tra testo, ritmo e coreografia.",
  "Runway":"Concept, styling e sicurezza devono raccontare una visione coerente dall'ingresso all'ultimo passo.",
  "Rusical":"Voce, coreografia e interpretazione si fondono in un numero musicale che richiede precisione e personalità.",
  "Snatch Game":"Le concorrenti devono improvvisare nei panni di una celebrità, conquistando le risate senza perdere il personaggio.",
  "Snatch Game of Love":"Le Queen devono improvvisare in un format di incontri dove tempi comici e spontaneità contano quanto il carisma.",
  "Stand Up":"Il pubblico è il giudice più immediato: scrittura, ritmo e presenza devono trasformare il materiale in risate vere.",
  "Talent Show":"Il palco è tutto loro: ogni Queen presenta il talento che meglio racconta la propria identità drag.",
  "The Bitchelor":"Le concorrenti devono improvvisare in un format di appuntamenti, facendo convivere personaggio, ascolto e comicità.",
  "The Bossy Rossy Show":"Una prova di improvvisazione mette alla prova spontaneità, ascolto e capacità di sostenere una scena."
};
const MINI_COPY: Record<string,string> = {
  "Reading challenge":"Una lettura ben piazzata può cambiare il clima del Werk Room: contano tempismo, osservazione e arguzia.",
  "Puppet mini-challenge":"Le Queen affidano ai pupazzi le proprie letture: creatività e senso del ritmo fanno la differenza.",
  "Photoshoot":"Una sessione fotografica mette alla prova espressività, controllo del corpo e capacità di raccontare un'immagine.",
  "Photo shoot":"Una sessione fotografica mette alla prova espressività, controllo del corpo e capacità di raccontare un'immagine.",
  "Mini ball":"Una prova lampo di styling richiede idee immediate e un occhio attento ai dettagli.",
  "Dance challenge":"Pochi secondi per imparare una coreografia e renderla personale: energia e memoria sono fondamentali.",
  "Quick improv":"Una situazione improvvisa richiede reazioni rapide e una personalità capace di tenere la scena.",
  "Backstage quiz":"Conoscere il gioco e le proprie rivali può diventare un vantaggio: attenzione e prontezza sono decisive.",
  "Runway sprint":"Una mini passerella a tempo mette alla prova gusto e capacità di decidere sotto pressione."
};
const VOICE_OPENERS: Record<Voice,string[]> = {
  comic:["Se devo dirla tutta, c'è una cosa che non cambierà:","Il mio piano è semplice:"],
  fashion:["La mia visione è chiara:","Ogni dettaglio racconta una scelta precisa:"],
  performer:["La mia energia parla da sola:","Il palco è il posto in cui so esattamente chi sono:"],
  strategist:["La mia strategia parte da qui:","Ho osservato abbastanza per sapere una cosa:"]
};
const STATE_LINES: Record<StoryState,string[]> = {
  FIRST:["sono qui per farmi notare senza chiedere il permesso.","voglio mostrare chi sono, non adattarmi a quello che si aspettano.","questa stagione deve avere la mia firma."],
  WIN:["questa vittoria dimostra che posso stare in cima.","ora voglio trasformare il momento in continuità.","le altre hanno un motivo in più per tenermi d'occhio."],
  HIGH:["essere tra le migliori è un buon inizio, ma voglio il primo posto.","la prova ha funzionato e adesso voglio confermarmi.","non sono venuta qui per fare da seconda scelta."],
  LOW:["una settimana storta è un dato, non una sentenza.","ho capito cosa non ha funzionato e sono pronta a reagire.","la prossima prova deve raccontare una storia diversa."],
  BTM2:["non ho intenzione di uscire in silenzio.","la pressione è alta, ma voglio ancora questo posto.","il lipsync è una possibilità per dimostrare quanto ci tengo."],
  SAFE:["essere al sicuro non basta: voglio lasciare il segno.","la prossima settimana voglio stare al centro della scena.","la zona SAFE è comoda, ma non ci voglio mettere radici."],
  ELIM:["il mio percorso finisce qui, ma non la mia storia.","esco dalla gara con qualcosa da raccontare.","non porto via la corona, ma porto via esperienza."]
};

function hashSeed(value:string):number {
  let hash=2166136261;
  for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return hash>>>0;
}
function seededRandom(seed:string):()=>number {
  let state=hashSeed(seed)||1;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}
function pick<T>(items:T[],rng:()=>number):T|undefined {return items.length?items[Math.floor(rng()*items.length)]:undefined;}
function queenName(id:string,names:Map<string,NarrativeQueen>):string {return names.get(id)?.name??"una Queen";}
function placementFor(ep:NarrativeEpisode,id:string):StoryState {
  const value=String(ep.placements?.[id]??"SAFE").toUpperCase();
  return value==="WIN"||value==="HIGH"||value==="LOW"||value==="BTM2"||value==="ELIM"?value:"SAFE";
}
function buildRecap(ep:NarrativeEpisode,names:Map<string,NarrativeQueen>):string {
  const winnerIds=ep.judgeFormat==="TEAMS"?(ep.challengeWinnerIds??[]):ep.challengeWinnerId?[ep.challengeWinnerId]:(ep.challengeWinnerIds??[]).slice(0,1);
  const winners=[...new Set(winnerIds)].map(id=>queenName(id,names));
  const bottomIds=ep.bottomIds?.length?ep.bottomIds:Object.entries(ep.placements).filter(([,p])=>p==="BTM2"||p==="LOW").map(([id])=>id);
  const bottom=[...new Set(bottomIds)].map(id=>queenName(id,names));
  const eliminated=(ep.eliminatedIds??[]).map(id=>queenName(id,names));
  const saved=ep.savedQueenId?queenName(ep.savedQueenId,names):null;
  const returning=ep.returningQueenId?queenName(ep.returningQueenId,names):null;
  const lines:string[]=[];
  if(winners.length)lines.push(ep.judgeFormat==="TEAMS"?"La vittoria di squadra ha premiato "+winners.join(" e ")+".":winners[0]+" ha conquistato la challenge e ora è la Queen da battere.");
  if(bottom.length)lines.push(bottom.join(" e ")+" hanno vissuto una settimana difficile, con il rischio eliminazione sempre presente.");
  if(saved)lines.push(saved+" è riuscita a salvarsi e può affrontare la nuova puntata con un po' di respiro.");
  if(eliminated.length)lines.push(eliminated.join(" e ")+" hanno lasciato la competizione: la loro assenza cambia gli equilibri del cast.");
  if(returning)lines.push(returning+" è rientrata in gara, rimettendo in discussione le strategie delle altre.");
  if(!lines.length&&ep.outcome==="NO_ELIMINATION")lines.push("La scorsa puntata non ha avuto eliminazioni: tutte tornano in Werk Room con la gara ancora aperta.");
  return "Nella puntata precedente, "+ep.challenge+" ha lasciato il segno. "+(lines.slice(0,3).join(" ")||"Il cast ha superato un altro passaggio della competizione.");
}
export function describeMainChallenge(challenge:string):string {
  return CHALLENGE_COPY[challenge]??"La prova "+challenge+" richiede creatività, presenza e capacità di adattarsi al format.";
}
export function buildMiniChallengeNarrative(mini?:string|null,winner?:string|null,reward?:string|null):string|null {
  if(!mini)return null;
  return (MINI_COPY[mini]??"Una prova rapida apre la settimana e assegna un piccolo vantaggio.")+(winner?" "+winner+" si è aggiudicata la mini challenge.":"")+(reward?" In palio: "+reward:"");
}
function queenArc(queen:NarrativeQueen,episodes:NarrativeEpisode[]):{dynamic:NarrativeDynamic;priority:number}|null {
  const history=episodes.filter(ep=>Object.prototype.hasOwnProperty.call(ep.placements??{},queen.id));
  if(!history.length)return null;
  const last=history[history.length-1],previous=history.length>1?history[history.length-2]:null;
  const p=placementFor(last,queen.id),prev=previous?placementFor(previous,queen.id):null;
  const recent=history.slice(-3).map(ep=>placementFor(ep,queen.id));
  const wins=history.filter(ep=>placementFor(ep,queen.id)==="WIN").length;
  let title="",text="",priority=1;
  if(last.returningQueenId===queen.id){title="Il ritorno";text=queen.name+" è tornata in gara. Ora deve dimostrare che il rientro può trasformarsi in una vera seconda occasione.";priority=8;}
  else if(p==="WIN"&&prev==="WIN"){title="Una serie da fermare";text=queen.name+" arriva da due vittorie consecutive: la sua continuità la mette al centro della competizione.";priority=10;}
  else if(p==="WIN"){title=wins>1?"La vittoria non è un caso":"La prima grande affermazione";text=wins>1?queen.name+" ha già dimostrato di poter vincere più di una volta. Le altre devono fare i conti con una concorrente sempre più credibile.":queen.name+" ha conquistato la sua prima vittoria. Il risultato cambia le aspettative nel Werk Room.";priority=9;}
  else if((p==="LOW"||p==="BTM2")&&(prev==="LOW"||prev==="BTM2")){title="La pressione aumenta";text=queen.name+" arriva da più settimane complicate. La prossima prova diventa un passaggio importante per il suo percorso.";priority=9;}
  else if(p==="BTM2"){title="Una settimana da dimenticare";text=queen.name+" ha affrontato il lipsync nella puntata precedente. Restare in gara le dà una possibilità concreta di cambiare passo.";priority=8;}
  else if(p==="LOW"){title="Il bisogno di riscatto";text=queen.name+" ha chiuso la scorsa prova in LOW e ora cerca una risposta immediata.";priority=7;}
  else if(p==="HIGH"&&prev==="HIGH"){title="La costanza paga";text=queen.name+" ha centrato due ottime performance consecutive e sta costruendo una traiettoria solida.";priority=6;}
  else if(p==="HIGH"){title="Sotto i riflettori";text=queen.name+" arriva da un HIGH e vuole trasformare una buona prova in una vittoria.";priority=5;}
  else if(recent.length===3&&recent.every(x=>x==="SAFE")){title="La zona di comfort";text=queen.name+" è rimasta al sicuro nelle ultime tre puntate, ma per scalare la classifica deve trovare un momento da protagonista.";priority=4;}
  const dynamicId="queen-"+queen.id+"-"+last.number;
  if(episodes.some(ep=>ep.dynamics?.some(item=>item.id===dynamicId)))return null;
  return text?{dynamic:{id:dynamicId,title:title+" · "+queen.name,text,kind:"queen"},priority}:null;
}
function relationshipDynamic(rel:NarrativeRelationship,names:Map<string,NarrativeQueen>,active:Set<string>,episodes:NarrativeEpisode[]):{dynamic:NarrativeDynamic;priority:number}|null {
  if(!active.has(rel.a)||!active.has(rel.b))return null;
  const a=queenName(rel.a,names),b=queenName(rel.b,names);
  const events=(rel.history??[]).filter(x=>x&&x!=="Relazione iniziale"),latest=events[events.length-1];
  if(latest){const eventId="relation-"+rel.id+"-"+hashSeed(latest);if(episodes.some(ep=>ep.dynamics?.some(item=>item.id===eventId)))return null;return{dynamic:{id:eventId,title:a+" × "+b+" · "+rel.type,text:latest,kind:"relationship"},priority:7+Math.min(2,events.length)};}
  const context:Record<string,string>={
    "Amiche":"L'amicizia tra "+a+" e "+b+" offre un punto di appoggio, ma la gara mette alla prova ogni alleanza.",
    "Alleate":a+" e "+b+" condividono un'alleanza che potrebbe diventare un vantaggio, se riusciranno a fidarsi fino in fondo.",
    "Rivali":"La rivalità tra "+a+" e "+b+" rende ogni confronto diretto più carico di tensione.",
    "Nemiche":"Tra "+a+" e "+b+" il rapporto è apertamente difficile: il Werk Room non può ignorarlo.",
    "Ex":"Il passato tra "+a+" e "+b+" continua a essere presente, anche quando entrambe provano a concentrarsi sulla gara.",
    "Mentor e protetta":a+" e "+b+" hanno un rapporto di guida e crescita che ora deve trovare un nuovo equilibrio.",
    "Crush":"Tra "+a+" e "+b+" c'è un'attrazione che rende il rapporto meno semplice da gestire.",
    "Familiari":"Il legame familiare tra "+a+" e "+b+" porta nella competizione aspettative e sensibilità particolari.",
    "In competizione":a+" e "+b+" puntano allo stesso obiettivo e nessuna delle due vuole fare un passo indietro."
  };
  const tension=rel.strength>=75?" Il loro legame è tra i più forti del Werk Room.":rel.strength<=35?" La fiducia tra loro è fragile e una divergenza può diventare un conflitto.":" Il rapporto resta in equilibrio, ma la competizione potrebbe cambiarlo.";
  const initialId="relation-"+rel.id+"-initial";
  if(episodes.some(ep=>ep.dynamics?.some(item=>item.id===initialId)))return null;
  return{dynamic:{id:initialId,title:a+" × "+b+" · "+rel.type,text:(context[rel.type]??a+" e "+b+" stanno ancora definendo il proprio rapporto.")+tension,kind:"relationship"},priority:rel.strength>=75||rel.strength<=35?6:3};
}
function voiceFor(queen:NarrativeQueen):Voice {
  const ranked=Object.entries(queen.skills??{}).filter(([,v])=>Number.isFinite(v)).sort((a,b)=>Number(b[1])-Number(a[1]));
  const first=ranked[0]?.[0],second=ranked[1]?.[0];
  if(first==="comedy"||first==="improv"||second==="comedy"||second==="improv")return"comic";
  if(first==="design"||first==="runway"||second==="design"||second==="runway")return"fashion";
  if(first==="dance"||first==="lipsync"||second==="dance"||second==="lipsync")return"performer";
  return"strategist";
}
function stateFor(queen:NarrativeQueen,episodes:NarrativeEpisode[]):StoryState {
  const history=episodes.filter(ep=>Object.prototype.hasOwnProperty.call(ep.placements??{},queen.id));
  return history.length?placementFor(history[history.length-1],queen.id):"FIRST";
}
function buildConfessionals(queens:NarrativeQueen[],activeIds:string[],episodes:NarrativeEpisode[],relationships:NarrativeRelationship[],rng:()=>number):NarrativeConfessional[] {
  const active=queens.filter(q=>activeIds.includes(q.id));
  const used=new Set(episodes.flatMap(ep=>(ep.confessionals??[]).map(item=>item.queenId+"|"+item.quote)));
  const relationCount=new Map<string,number>();
  for(const rel of relationships){relationCount.set(rel.a,(relationCount.get(rel.a)??0)+1);relationCount.set(rel.b,(relationCount.get(rel.b)??0)+1);}
  const ranked=active.map(queen=>{const state=stateFor(queen,episodes),priority=(state==="WIN"||state==="BTM2"||state==="LOW"?5:state==="HIGH"?4:2)+Math.min(2,relationCount.get(queen.id)??0)+rng()*0.5;return{queen,state,priority};}).sort((a,b)=>b.priority-a.priority);
  return ranked.slice(0,Math.min(3,active.length)).map(({queen,state})=>{
    const combinations=VOICE_OPENERS[voiceFor(queen)].flatMap(open=>STATE_LINES[state].map(line=>open+" "+line));
    const available=combinations.filter(quote=>!used.has(queen.id+"|"+quote));
    const quote=pick(available.length?available:combinations,rng)??combinations[0];
    used.add(queen.id+"|"+quote);
    return{queenId:queen.id,queenName:queen.name,quote};
  });
}
function buildDynamics(input:BuildEpisodeNarrativeInput,names:Map<string,NarrativeQueen>):NarrativeDynamic[] {
  const active=new Set(input.activeQueenIds),items:Array<{dynamic:NarrativeDynamic;priority:number}>=[];
  for(const q of input.queens){if(active.has(q.id)){const arc=queenArc(q,input.previousEpisodes);if(arc)items.push(arc);}}
  for(const rel of input.relationships){const item=relationshipDynamic(rel,names,active,input.previousEpisodes);if(item)items.push(item);}
  if(input.miniChallenge&&input.miniChallengeWinnerId){const winner=queenName(input.miniChallengeWinnerId,names);items.push({dynamic:{id:"mini-"+input.miniChallengeWinnerId+"-"+input.episodeNumber,title:"Mini challenge · "+winner,text:winner+" ha vinto "+input.miniChallenge+(input.miniReward?" e ha ottenuto: "+input.miniReward:"."),kind:"queen"},priority:5});}
  const unique=new Map<string,{dynamic:NarrativeDynamic;priority:number}>();
  for(const item of items){const old=unique.get(item.dynamic.id);if(!old||item.priority>old.priority)unique.set(item.dynamic.id,item);}
  return[...unique.values()].sort((a,b)=>b.priority-a.priority||a.dynamic.id.localeCompare(b.dynamic.id)).slice(0,5).map(x=>x.dynamic);
}
export function buildEpisodeNarrative(input:BuildEpisodeNarrativeInput):EpisodeNarrativeSections {
  const names=new Map<string,NarrativeQueen>();
  for(const queen of input.queens)names.set(queen.id,queen);
  const seed=[input.seed??"renqd-season",input.episodeNumber,input.challenge,input.activeQueenIds.join(","),input.previousEpisodes.map(ep=>ep.number+":"+ep.challenge+":"+Object.entries(ep.placements).map(([id,p])=>id+"="+p).join(",")).join("|"),input.relationships.map(r=>r.id+":"+r.type+":"+r.strength+":"+r.history.join("/")).join("|")].join("::");
  const rng=input.rng??seededRandom(seed),previous=[...input.previousEpisodes].sort((a,b)=>a.number-b.number),last=previous[previous.length-1];
  const opening=pick(input.episodeNumber===1?OPENERS.first:OPENERS.next,rng)??OPENERS.first[0];
  const recap=last?buildRecap(last,names):null;
  const storyDynamics=buildDynamics(input,names);
  const quotes=buildConfessionals(input.queens,input.activeQueenIds,previous,input.relationships,rng);
  const challengeIntro=describeMainChallenge(input.challenge);
  const miniWinner=input.miniChallengeWinnerId?queenName(input.miniChallengeWinnerId,names):null;
  const miniChallengeIntro=buildMiniChallengeNarrative(input.miniChallenge,miniWinner,input.miniReward);
  const fullText=[opening,recap,challengeIntro,miniChallengeIntro].filter(Boolean).join(" ");
  return{opening,recap,dynamics:storyDynamics,confessionals:quotes,challengeIntro,miniChallengeIntro,fullText};
}
