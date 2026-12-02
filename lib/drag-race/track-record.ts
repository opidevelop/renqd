export type TrackRecordPlacementScore = {
  placement_key: string;
  label: string;
  score: number;
  color: string;
  sort_order: number;
};
export type TrackRecordEpisode = {
  number: number;
  title: string;
  subtitle?: string | null;
  counts_for_ppe?: boolean;
  mini_challenge?: string | null;
  maxi_challenge?: string | null;
  lip_sync_song?: string | null;
};
export type TrackRecordResult = {
  episode: number;
  placement: string | null;
  border?: string | null;
  subtexts?: string[];
};
export type TrackRecordQueen = {
  id?: string;
  name: string;
  image_url?: string | null;
  winner?: boolean;
  age?: number | null;
  location?: string | null;
  final_placement?: string | null;
  results: TrackRecordResult[];
  ppe_episode_numbers?: number[];
  elimination_tie_order?: number | null;
};
export type TrackRecordData = {
  source_template_id?: string | null;
  franchise_code?: string;
  season_number?: number;
  year?: number | null;
  episodes: TrackRecordEpisode[];
  queens: TrackRecordQueen[];
  custom_placements?: Array<{ placement_key: string; label: string; score: number; color: string }>;
  custom_borders?: Array<{ id: string; label: string; color: string; width: number }>;
  custom_subtexts?: Array<{ id: string; label: string; text: string }>;
  settings?: {
    auto_fill_out?: boolean;
    show_rank?: boolean;
    show_photos?: boolean;
    font_size?: number;
    cell_padding?: number;
    photo_size?: number;
    table_font?: string;
  };
  source_metadata?: { source_id?: string; source_version?: string; source_url?: string; generated_at?: string; placement_mode?: "MANUAL"; source_sheet?: string; source_file?: string; imported_at?: string };
};

export const QUINT_PLACEMENTS: TrackRecordPlacementScore[] = [
  ["WIN","WIN","#183b80"],["WIN_LSWIN","WIN","#152b65"],["WIN_LSLOSS","WIN","#65c5e8"],["WIN_LSTIE","WIN","#416d98"],
  ["TOP","TOP","#58c5e8"],["HIGH","HIGH","#b7e1ee"],["HIGH_TEAM","HIGH TEAM","#8de0d4"],["HIGH_TEAM_PRAISED","HIGH TEAM PRAISED","#54bdb6"],
  ["SAFE","SAFE","#f7f7fc"],["IN","IN","#d7f6f7"],["LOW","LOW","#f4b7c8"],["BTM","BTM","#f07b65"],
  ["ELIM","ELIM","#f04444"],["FELIM","ELIM","#98543c"],["EXTM","EXTM","#dc3030"],["WINNER","WINNER","#f5d547"],
  ["RUNNERUP","RUNNER UP","#c5c7ce"],["MISSCON","MISS CON","#00d9df"],["FIN_TOP3","TOP 3","#a7e6a3"],["FIN_TOP4","TOP 4","#62d98a"],
  ["LSFTC","LSFTC","#ffae00"],["LSFTC_L1","LOST 1ST ROUND","#ff7c00"],["LSFTC_L2","LOST 2ND ROUND","#ffae00"],["LSFTC_L3","LOST 3RD ROUND","#ffd100"],
  ["SAFE_R1","SAFE R1","#ef9999"],["SAFE_R2","SAFE R2","#d66c6c"],["SAFE_R3","SAFE R3","#c92845"],
  ["SMACK_LOSS","LOSS","#ff9e9e"],["SMACK_WIN","WIN","#87c9ee"],["SMACK_SOLO","SOLO","#a8e6a1"],
  ["FAME","FAME GAMES WINNER","#c7ddb5"],["RUN","RUN","#d3ffb5"],["GUEST","GUEST","#dcdcdc"],["DEPT","DEPT","#d9a8d9"],
  ["RTRN","RTRN","#efa52b"],["QUIT","QUIT","#d989a6"],["DISQ","DISQ","#252525"],["ELIM_R1","ELIM","#8f1717"],
  ["CUT","CUT","#ed3535"],["HIGH_CUT","HIGH + CUT","#d66d73"],["BLOCK","BLOCK","#d82e2e"],["HIGH_BLOCK","HIGH + BLOCK","#d66d73"],
  ["OUT_EVENT","OUT","#79509a"],["LPRZW","WINNER","#c7ddb5"],["LPRZ_L1","LOST 1ST ROUND","#75975e"],["LPRZ_L2","LOST 2ND ROUND","#87ab69"],
  ["LPRZ_L3","LOST 3RD ROUND","#a3c585"],["LPRZ_L4","LOST 4TH ROUND","#b9d3a2"]
].map(([placement_key,label,color],sort_order)=>({placement_key:String(placement_key),label:String(label),color:String(color),score:0,sort_order:sort_order+1000}));

export const QUINT_BORDERS = [
  {id:"POTION",label:"POTION",color:"#fe4eda",width:3},
  {id:"BEAVER",label:"BEAVER",color:"#d4a900",width:3},
  {id:"CHOCOLATE",label:"CHOCOLATE",color:"#8b4513",width:3},
  {id:"SAVED",label:"SAVED",color:"#ffed00",width:3}
];
export const QUINT_SUBTEXTS = [
  {id:"MINI",label:"MINI",text:"Mini\nChall.\nWinner"},
  {id:"TEAMCAP",label:"TEAM CAPTAIN",text:"Team\nCaptain"},
  {id:"DOUBLEDIAM",label:"DOUBLE DIAMOND",text:"Double\nDiam."},
  {id:"GIFT",label:"GIFTED BADGE",text:"Gifted Badge"}
];

const ELIMINATION_PLACEMENTS = new Set(["ELIM","FELIM","DELIM","ELIM_R1","EXTM","QUIT","DISQ","DEPT","CUT","HIGH_CUT","OUT_EVENT"]);
const FINALE_PLACEMENTS = new Set(["WINNER","RUNNERUP","MISSCON","FIN_TOP3","FIN_TOP4","LSFTC","LSFTC_L1","LSFTC_L2","LSFTC_L3","LPRZW","LPRZ_L1","LPRZ_L2","LPRZ_L3","LPRZ_L4"]);
const TERMINAL_PLACEMENTS = new Set([...ELIMINATION_PLACEMENTS,...FINALE_PLACEMENTS]);
const canonical = (value: string | null | undefined) => String(value ?? "EMPTY").trim().toUpperCase().replace(/[\s-]+/g,"_");
const isRtrnCombo = (value: string) => value.startsWith("RTRN_");
const isQuitCombo = (value: string) => value.startsWith("QUIT_");
const isDisqCombo = (value: string) => value.startsWith("DISQ_");
const isDeptCombo = (value: string) => value.startsWith("DEPT_");

function terminalBase(raw: string): string {
  if (isQuitCombo(raw)) return "QUIT";
  if (isDisqCombo(raw)) return "DISQ";
  if (isDeptCombo(raw)) return "DEPT";
  return raw;
}
function hasTerminalPlacement(queen: TrackRecordQueen): boolean {
  if(queen.winner||["RUNNER_UP","THIRD","4TH","5TH","6TH","7TH","8TH","9TH","10TH","MISS_CON"].includes(canonical(queen.final_placement)))return true;
  let lastTerminal = -1;
  let lastReturn = -1;
  queen.results.slice().sort((a,b)=>a.episode-b.episode).forEach(result=>{
    const raw=canonical(result.placement);
    if(raw==="RTRN"||isRtrnCombo(raw)){
      lastReturn=result.episode;
      if(isRtrnCombo(raw)&&TERMINAL_PLACEMENTS.has(terminalBase(raw.slice(5)))) lastTerminal=result.episode;
      return;
    }
    if(TERMINAL_PLACEMENTS.has(terminalBase(raw))) lastTerminal=result.episode;
  });
  return lastTerminal>=0&&lastReturn<=lastTerminal;
}
type ExitInfo={priority:number;tieKey:string};
function getExitInfo(queen: TrackRecordQueen, episodeCount:number): ExitInfo {
  const values=queen.results.slice().sort((a,b)=>a.episode-b.episode).map(result=>({episode:result.episode,raw:canonical(result.placement)}));
  const has=(id:string)=>values.some(item=>item.raw===id);
  if(queen.winner||has("WINNER")) return {priority:episodeCount+1000,tieKey:"FINAL:WINNER"};
  if(queen.final_placement==="RUNNER_UP"||has("RUNNERUP")) return {priority:episodeCount+999,tieKey:"FINAL:RUNNERUP"};
  if(queen.final_placement==="THIRD") return {priority:episodeCount+998,tieKey:"FINAL:LSFTC_L3"};
  if(queen.final_placement==="4TH") return {priority:episodeCount+997,tieKey:"FINAL:LSFTC_SEMI"};
  if(queen.final_placement==="5TH") return {priority:episodeCount+996,tieKey:"FINAL:5TH"};
  if(queen.final_placement==="6TH") return {priority:episodeCount+995,tieKey:"FINAL:6TH"};
  if(queen.final_placement==="7TH") return {priority:episodeCount+994,tieKey:"FINAL:7TH"};
  if(queen.final_placement==="8TH") return {priority:episodeCount+993,tieKey:"FINAL:8TH"};
  if(queen.final_placement==="9TH") return {priority:episodeCount+992,tieKey:"FINAL:9TH"};
  if(queen.final_placement==="10TH") return {priority:episodeCount+991,tieKey:"FINAL:10TH"};
  if(queen.final_placement==="MISS_CON") return {priority:episodeCount,tieKey:"EXIT:"+episodeCount};
  if(has("LSFTC_L3")) return {priority:episodeCount+998,tieKey:"FINAL:LSFTC_L3"};
  if(has("LSFTC_L1")||has("LSFTC_L2")) return {priority:episodeCount+997,tieKey:"FINAL:LSFTC_SEMI"};
  const eliminations:number[]=[];
  const returns:number[]=[];
  let firstFinale=-1;
  for(const item of values){
    const raw=item.raw;
    if(raw==="RTRN"||isRtrnCombo(raw)){
      returns.push(item.episode);
      if(isRtrnCombo(raw)){
        const base=terminalBase(raw.slice(5));
        if(ELIMINATION_PLACEMENTS.has(base)) eliminations.push(item.episode);
        else if(FINALE_PLACEMENTS.has(base)&&firstFinale<0) firstFinale=item.episode;
      }
      continue;
    }
    const base=terminalBase(raw);
    if(ELIMINATION_PLACEMENTS.has(base)) eliminations.push(item.episode);
    else if(FINALE_PLACEMENTS.has(base)&&firstFinale<0) firstFinale=item.episode;
  }
  const effective=eliminations.find(ep=>!returns.some(returnEp=>returnEp>ep));
  const exitEpisode=effective??(firstFinale>=0?firstFinale:null);
  return exitEpisode===null?{priority:-1000,tieKey:"UNKNOWN"}:{priority:exitEpisode,tieKey:"EXIT:"+exitEpisode};
}
function ordinal(value:number):string {
  const n=Math.max(1,Math.trunc(value));
  const last100=n%100;
  if(last100>=11&&last100<=13)return n+"th";
  const last10=n%10;
  return n+(last10===1?"st":last10===2?"nd":last10===3?"rd":"th");
}
function rankRange(min:number,max:number):string {
  if(min===max)return ordinal(min);
  if(max===min+1)return ordinal(min)+"/"+ordinal(max);
  return ordinal(min)+"-"+ordinal(max);
}

export function calculateTrackRecordPPE(queen: TrackRecordQueen, episodes: TrackRecordEpisode[], rules: TrackRecordPlacementScore[], custom: TrackRecordData["custom_placements"] = []) {
  const scoreMap = new Map<string, number>();
  for (const rule of rules) scoreMap.set(rule.placement_key, Number(rule.score));
  for (const rule of custom ?? []) scoreMap.set(rule.placement_key, Number(rule.score));
  const eligible = queen.ppe_episode_numbers ?? episodes.filter(ep => ep.counts_for_ppe !== false && !ep.title.toLowerCase().includes("final")).map(ep => ep.number);
  const values = queen.results.filter(result => eligible.includes(result.episode) && result.placement !== null && scoreMap.has(result.placement)).map(result => scoreMap.get(result.placement!)!);
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

export function sortTrackRecordQueens(data: TrackRecordData, rules: TrackRecordPlacementScore[]) {
  const total=data.queens.length;
  const rows=data.queens.map((queen,index)=>{
    const ppe=calculateTrackRecordPPE(queen,data.episodes,rules,data.custom_placements);
    const eliminated=hasTerminalPlacement(queen);
    return {...queen,ppe,eliminated,original_index:index,exit_info:getExitInfo(queen,data.episodes.length),calculated_rank:"TBA",rank_position:null as number|null};
  });
  const ranked=rows.filter(row=>hasTerminalPlacement(row)).map(row=>({row,exit:row.exit_info}));
  ranked.sort((a,b)=>a.exit.priority-b.exit.priority);
  const tieGroups=new Map<string,typeof ranked>();
  for(const item of ranked){const group=tieGroups.get(item.exit.tieKey)??[];group.push(item);tieGroups.set(item.exit.tieKey,group);}
  let eliminatedSoFar=0;
  const processed=new Set<string>();
  for(const item of ranked){
    const key=item.exit.tieKey;
    if(processed.has(key))continue;
    processed.add(key);
    const group=tieGroups.get(key)??[];
    const rankStart=total-eliminatedSoFar;
    const rankEnd=rankStart-group.length+1;
    const label=group.length===1?ordinal(rankStart):rankRange(rankEnd,rankStart);
    group.forEach(entry=>{entry.row.calculated_rank=label;entry.row.rank_position=rankStart;});
    eliminatedSoFar+=group.length;
  }
  return rows;
}

export function getTrackRecordPlacementLabel(placement:string|null|undefined,rules:TrackRecordPlacementScore[]):string {
  if(!placement)return "";
  return rules.find(rule=>rule.placement_key===placement)?.label??QUINT_PLACEMENTS.find(rule=>rule.placement_key===placement)?.label??placement;
}
