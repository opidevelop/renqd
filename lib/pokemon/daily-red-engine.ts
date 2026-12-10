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
    set("Cradily",["gigadrain","ancientpower","recover","toxic"]),set("Armaldo",["xscissor","stoneedge","aquajet"...[truncated]