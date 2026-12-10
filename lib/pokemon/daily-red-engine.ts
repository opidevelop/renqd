import { Battle, Teams, Dex } from "@pkmn/sim";

type TeamSet = { species: string; moves: string[]; level: number; nature?: string; ability?: string; item?: string; teraType?: string };
type Trainer = { id: string; name: string; difficulty: "Facile"|"Media"|"Alta"|"Altissima"; ai: "easy"|"medium"|"hard"|"expert"; team: TeamSet[] };
const set = (species: string, moves: string[]): TeamSet => {
  const data=Dex.species.get(species);
  return { species, moves, level:50, ability:data.abilities["0"], item:"Sitrus Berry", teraType:data.types[0] };
};

export const DAILY_RED_TRAINERS: Trainer[] = [
  { id:"red",name:"Rosso",difficulty:"Media",ai:"medium",team:[
    set("Pikachu",["thunderbolt","voltswitch","quickattack","irontail"]),set("Charizard",["flamethrower","airslash","dragonclaw","roost"]),
    set("Venusaur",["gigadrain","sludgebomb","sleeppowder","synthesis"]),set("Blastoise",["surf","icebeam","darkpulse","rapidspin"]),
    set("Snorlax",["bodyslam","crunch","earthquake","rest"]),set("Lapras",["surf","icebeam","thunderbolt","perishsong"])
  ]},
  { id:"cynthia",name:"Camilla",difficulty:"Alta",ai:"hard",team:[
    set("Spiritomb",["shadowball","darkpulse","willowisp","suckerpunch"]),set("Garchomp",["earthquake","dragonclaw","stoneedge","swordsdance"]),
    set("Lucario",["aurasphere","flashcannon","vacuumwave","nastyplot"]),set("Milotic",["scald","icebeam","recover","haze"]),
    set("Roserade",["energyball","sludgebomb","sleeppowder","toxicspikes"]),set("Togekiss",["airslash","dazzlinggleam","aurasphere","roost"])
  ]},
  { id:"steven",name:"Rocco",difficulty:"Alta",ai:"hard",team:[
    set("Metagross",["meteormash","zenheadbutt","earthquake","bulletpunch"]),set("Aggron",["heavyslam","stoneedge","earthquake","irondefense"]),
    set("Skarmory",["bravebird","ironhead","roost","spikes"]),set("Claydol",["earthpower","psychic","rapidspin","stealthrock"]),
    set("Cradily",["gigadrain","ancientpower","recover","toxic"]),set("Armaldo",["xscissor","stoneedge","aquajet","swordsdance"])
  ]},
  { id:"ash",name:"Ash",difficulty:"Altissima",ai:"expert",team:[
    set("Pikachu",["thunderbolt","voltswitch","quickattack","irontail"]),set("Charizard",["flareblitz","airslash","dragonclaw","roost"]),
    set("Lucario",["closecombat","meteormash","extremespeed","swordsdance"]),set("Gengar",["shadowball","sludgebomb","focusblast","thunderbolt"]),
    set("Dragonite",["dragonclaw","earthquake","extremespeed","roost"]),set("Sceptile",["leafblade","dragonclaw","rockslide","swordsdance"])
  ]},
  { id:"diantha",name:"Diantha",difficulty:"Media",ai:"medium",team:[
    set("Gardevoir",["moonblast","psychic","shadowball","thunderbolt"]),set("Hawlucha",["closecombat","acrobatics","swordsdance","stoneedge"]),
    set("Aurorus",["icebeam","earthpower","thunderbolt","ancientpower"]),set("Tyrantrum",["headsmash","dragonclaw","earthquake","crunch"]),
    set("Gourgeist",["shadowball","seedbomb","willowisp","synthesis"]),set("Goodra",["dragonpulse","flamethrower","thunderbolt","icebeam"])
  ]},
  { id:"lucinda",name:"Lucinda",difficulty:"Media",ai:"medium",team:[
    set("Piplup",["surf","icebeam","flashcannon","grassknot"]),set("Mamoswine",["earthquake","iciclecrash","iceshard","stoneedge"]),
    set("Togekiss",["airslash","dazzlinggleam","aurasphere","roost"]),set("Pachirisu",["nuzzle","superfang","voltswitch","charm"]),
    set("Quilava",["flamethrower","swift","quickattack","extrasensory"]),set("Ambipom",["doublehit","fakeout","uturn","lowkick"])
  ]},
  { id:"camelia",name:"Camelia",difficulty:"Facile",ai:"easy",team:[
    set("Emolga",["thunderbolt","acrobatics","uturn","nuzzle"]),set("Zebstrika",["wildcharge","flamecharge","quickattack","voltswitch"]),
    set("Eelektross",["thunderbolt","flamethrower","gigadrain","crunch"]),set("Ampharos",["thunderbolt","powergem","focusblast","thunderwave"]),
    set("Rotom",["thunderbolt","voltswitch","shadowball","willowisp"]),set("Joltik",["bugbuzz","thunderbolt","energyball","stickyweb"])
  ]},
  { id:"serena",name:"Serena",difficulty:"Facile",ai:"easy",team:[
    set("Delphox",["flamethrower","psychic","dazzlinggleam","shadowball"]),set("Sylveon",["hypervoice","moonblast","shadowball","calmmind"]),
    set("Pancham",["drainpunch","crunch","rocktomb","bulkup"]),set("Absol",["knockoff","nightslash","playrough","swordsdance"]),
    set("Meowstic",["psychic","thunderbolt","shadowball","calmmind"]),set("Goodra",["dragonpulse","flamethrower","thunderbolt","icebeam"])
  ]}
];

export const DAILY_RED_PLAYER_TEAM: TeamSet[] = [
  set("Pikachu",["thunderbolt","voltswitch","quickattack","irontail"]),
  set("Charizard",["flamethrower","airslash","dragonclaw","roost"]),
  set("Greninja",["surf","darkpulse","icebeam","uturn"]),
  set("Gardevoir",["moonblast","psychic","shadowball","thunderbolt"]),
  set("Lucario",["aurasphere","flashcannon","extremespeed","swordsdance"]),
  set("Garchomp",["earthquake","dragonclaw","stoneedge","swordsdance"])
];

export function getDailyRedTrainer(date: string) {
  const index = Number(date.replaceAll("-", "")) % DAILY_RED_TRAINERS.length;
  return DAILY_RED_TRAINERS[index];
}

export function getDailyRedTrainerById(trainerId: string) {
  return DAILY_RED_TRAINERS.find((trainer) => trainer.id === trainerId) ?? null;
}

export function getDailyRedTrainerSpriteKey(trainerId: string) {
  const spriteAliases: Record<string, string> = { lucinda: "dawn", camelia: "elesa" };
  return spriteAliases[trainerId] ?? trainerId;
}

export function getDailyRedTrainerOptions() {
  return DAILY_RED_TRAINERS.map(({ id, name, difficulty }) => ({ id, name, difficulty, spriteKey: getDailyRedTrainerSpriteKey(id) }));
}

function packedTeam(team: TeamSet[]) {
  return Teams.pack(team as never);
}

export function createDailyRedBattle(date: string, trainerId?: string) {
  const trainer = trainerId ? getDailyRedTrainerById(trainerId) : getDailyRedTrainer(date);
  if (!trainer) throw new Error("Allenatore Daily Red non disponibile.");
  const battle = new Battle({ formatid:"gen9customgame" as never });
  // Register both players before resolving team preview. The simulator does not
  // expose both sides' requests until the second player has joined; resolving
  // either side earlier can leave the opposing active slot uninitialized.
  battle.setPlayer("p1",{name:"Renqd",team:packedTeam(DAILY_RED_PLAYER_TEAM)});
  battle.setPlayer("p2",{name:trainer.name,team:packedTeam(trainer.team)});
  if (battle.p1.requestState==="teampreview") battle.choose("p1","team 123456");
  if (battle.p2.requestState==="teampreview") battle.choose("p2","team 123456");
  if (battle.p1.requestState!=="move" || battle.p2.requestState!=="move") {
    throw new Error("Daily Red: anteprima squadre non completata correttamente.");
  }
  for (const side of [battle.p1,battle.p2]) {
    if (!side.active[0] || typeof side.active[0].getMoveRequestData!=="function") {
      throw new Error("Daily Red: Pokémon attivo non inizializzato dal simulatore.");
    }
  }
  return { battle, trainer };
}

type MoveChoice = { id: string; move: string; pp?: number; disabled?: boolean };
type RequestShape = { active?: Array<{ moves?: MoveChoice[] }>; forceSwitch?: boolean[] };

export function chooseDailyRedAiMove(battle: Battle, ai: Trainer) {
  const side = battle.p2;
  if (side.requestState==="switch") {
    const next = side.pokemon.findIndex((pokemon) => pokemon.hp > 0 && !pokemon.isActive);
    return "switch "+(next>=0?next+1:1);
  }
  if (side.requestState!=="move") return null;
  const request = side.activeRequest as unknown as RequestShape | null;
  const moves = request?.active?.[0]?.moves ?? [];
  const legal = moves.map((move,index)=>({move,index,data:battle.dex.moves.get(move.id)}))
    .filter(entry=>!entry.move.disabled&&entry.move.pp!==0);
  if (!legal.length) return "move 1";
  if (ai.ai==="easy") return "move "+(legal[Math.floor(Math.random()*legal.length)].index+1);
  const active = side.active[0];
  const target = battle.p1.active[0];
  const ranked = legal.map(entry=>{
    const stab = active?.getTypes().includes(entry.data.type) ? 1.5 : 1;
    const priority = Number(entry.data.priority??0)*30;
    const power = Number(entry.data.basePower??0);
    const accuracy = typeof entry.data.accuracy==="number" ? entry.data.accuracy/100 : 1;
    const difficultyBonus = ai.ai==="expert" ? priority+power*stab*accuracy : ai.ai==="hard" ? power*stab*accuracy+priority : power*accuracy;
    return {...entry,score:difficultyBonus};
  }).sort((a,b)=>b.score-a.score);
  void target;
  const tera = ai.ai==="expert" && Boolean((request?.active?.[0] as unknown as {canTerastallize?:string})?.canTerastallize);
  return "move "+(ranked[0].index+1)+(tera?" terastallize":"");
}

export function getDailyRedBattleView(battle: Battle, trainer: Trainer) {
  const request = battle.p1.activeRequest as unknown as RequestShape | null;
  const moves = request?.active?.[0]?.moves ?? [];
  return {
    trainer: { id:trainer.id, spriteKey:getDailyRedTrainerSpriteKey(trainer.id), name:trainer.name, difficulty:trainer.difficulty },
    turn: battle.turn,
    ended: battle.ended,
    winner: battle.winner,
    requestState: battle.p1.requestState,
    canTerastallize:Boolean((request?.active?.[0] as unknown as {canTerastallize?:string})?.canTerastallize),
    moves: moves.map((move,index)=>{
      const data=battle.dex.moves.get(move.id);
      return { index, id:move.id, name:data.name, type:data.type, category:data.category, power:data.basePower, pp:move.pp??0, disabled:Boolean(move.disabled) };
    }),
    playerTeam: battle.p1.pokemon.map(pokemon=>({
      name:pokemon.species.name,id:pokemon.species.num,hp:pokemon.hp,maxHp:pokemon.maxhp,
      status:pokemon.status,fainted:pokemon.fainted,active:pokemon.isActive
    })),
    opponentTeam: battle.p2.pokemon.map(pokemon=>({
      name:pokemon.species.name,id:pokemon.species.num,hp:pokemon.hp,maxHp:pokemon.maxhp,
      status:pokemon.status,fainted:pokemon.fainted,active:pokemon.isActive
    })),
    log: battle.log.slice(-36),
    survivors: battle.p1.pokemonLeft,
    opponentSurvivors: battle.p2.pokemonLeft
  };
}
