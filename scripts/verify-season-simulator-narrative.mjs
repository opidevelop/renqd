import assert from "node:assert/strict";
import { buildEpisodeNarrative, buildMiniChallengeNarrative, describeMainChallenge } from "../lib/drag-race/season-simulator-narrative.ts";

const queens=[
  {id:"a",name:"Aurora",skills:{comedy:13,improv:12,acting:9}},
  {id:"b",name:"Bianca",skills:{design:14,runway:13,acting:8}},
  {id:"c",name:"Cleo",skills:{dance:14,lipsync:13,comedy:7}},
  {id:"d",name:"Dahlia",skills:{acting:10,improv:9,runway:8}}
];
const firstInput={
  episodeNumber:1,challenge:"Design",activeQueenIds:["a","b","c","d"],queens,previousEpisodes:[],
  relationships:[
    {id:"ab",a:"a",b:"b",type:"Rivali",strength:64,history:["Relazione iniziale"]},
    {id:"ac",a:"a",b:"c",type:"Nemiche",strength:78,history:["Relazione iniziale"]},
    {id:"bd",a:"b",b:"d",type:"Amiche",strength:58,history:["Relazione iniziale"]}
  ],
  miniChallenge:"Reading challenge",miniChallengeWinnerId:"b",miniReward:"Un vantaggio nella scelta dell'ordine",seed:"test-season"
};
const first=buildEpisodeNarrative(firstInput),again=buildEpisodeNarrative(firstInput);
assert.equal(first.recap,null,"la prima puntata non deve inventare un recap");
assert.equal(first.fullText,again.fullText,"la narrazione deve essere riproducibile con gli stessi dati");
assert.deepEqual(first.dynamics,again.dynamics,"le dinamiche devono essere deterministiche");
assert.ok(first.dynamics.length<=5,"What happened behind the scenes deve mostrare al massimo cinque dinamiche");
assert.equal(first.confessionals.length,3,"il cast iniziale deve avere tre confessionali");
assert.ok(first.dynamics.some(item=>item.id==="mini-b-1"),"la vincitrice della mini challenge deve comparire tra le dinamiche");
assert.ok(first.challengeIntro.includes("passerella"),"la challenge deve avere una descrizione specifica");
assert.ok(first.miniChallengeIntro?.includes("Bianca"),"il recap mini challenge deve nominare la vincitrice");

const previousEpisode={
  number:1,challenge:"Snatch Game",judgeFormat:"STANDARD",
  placements:{a:"WIN",b:"HIGH",c:"BTM2",d:"ELIM"},challengeWinnerId:"a",challengeWinnerIds:["a","b","c"],
  bottomIds:["c"],savedQueenId:null,lipsyncWinnerId:"c",eliminatedIds:["d"],outcome:"ELIMINATION",
  confessionals:first.confessionals,dynamics:first.dynamics
};
const second=buildEpisodeNarrative({
  episodeNumber:2,challenge:"Snatch Game",activeQueenIds:["a","b","c"],queens,previousEpisodes:[previousEpisode],
  relationships:[
    {id:"ab",a:"a",b:"b",type:"Rivali",strength:72,history:["Relazione iniziale","Episodio 1: Aurora conquista la vittoria proprio mentre Bianca resta in HIGH."]},
    {id:"ac",a:"a",b:"c",type:"Nemiche",strength:82,history:["Relazione iniziale"]}
  ],seed:"test-season"
});
assert.ok(second.recap?.includes("Aurora"),"il recap deve citare la vincitrice effettiva dell'episodio precedente");
assert.ok(second.recap?.includes("Dahlia"),"il recap deve ricordare l'eliminata");
assert.ok(second.dynamics.some(item=>item.kind==="relationship"),"le dinamiche devono includere la storia delle relazioni");
assert.ok(second.confessionals.every(item=>item.queenId!=="d"),"le eliminate non devono ricevere confessionali del cast attivo");
assert.ok(second.confessionals.every(item=>!first.confessionals.some(old=>old.queenId===item.queenId&&old.quote===item.quote)),"una Queen non deve ripetere il proprio confessional nella stessa stagione");
assert.ok(second.dynamics.length<=5,"il limite massimo di cinque dinamiche deve valere anche nelle puntate successive");
assert.ok(describeMainChallenge("Snatch Game").includes("improvvisare"),"la descrizione Snatch Game deve essere contestuale");
assert.equal(buildMiniChallengeNarrative(null),null,"una mini challenge assente non deve generare testo");

const secondEpisodeForHistory={
  ...previousEpisode,number:2,challenge:"Snatch Game",placements:{a:"HIGH",b:"WIN",c:"SAFE",d:"ELIM"},
  challengeWinnerId:"b",bottomIds:[],eliminatedIds:[],dynamics:second.dynamics,confessionals:second.confessionals
};
const third=buildEpisodeNarrative({
  episodeNumber:3,challenge:"Ball",activeQueenIds:["a","b","c"],queens,
  previousEpisodes:[previousEpisode,secondEpisodeForHistory],
  relationships:[
    {id:"ab",a:"a",b:"b",type:"Rivali",strength:72,history:["Relazione iniziale","Episodio 1: Aurora conquista la vittoria proprio mentre Bianca resta in HIGH."]},
    {id:"ac",a:"a",b:"c",type:"Nemiche",strength:82,history:["Relazione iniziale"]}
  ],seed:"test-season"
});
assert.ok(!third.dynamics.some(item=>item.id.startsWith("relation-ab-")),"lo stesso evento relazionale non deve essere ripetuto nelle puntate successive");

console.log("Season Simulator narrative verification passed.");
