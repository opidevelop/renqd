import assert from "node:assert/strict";
import {
  buildEpisodeNarrative,
  buildMiniChallengeNarrative,
  describeMainChallenge,
  updateRelationshipsAfterEpisode,
} from "../lib/drag-race/season-simulator-narrative.ts";

const queens = [
  { id: "a", name: "Aurora" },
  { id: "b", name: "Bianca" },
  { id: "c", name: "Cleo" },
  { id: "d", name: "Dahlia" },
];
const previousEpisode = {
  number: 1,
  challenge: "Snatch Game",
  placements: { a: "WIN", b: "HIGH", c: "BTM2", d: "ELIM" },
  challengeWinnerId: "a",
  challengeWinnerIds: ["a", "b", "c"],
  judgeFormat: "STANDARD",
  bottomIds: ["c"],
  savedQueenId: null,
  lipsyncWinnerId: "c",
  eliminatedIds: ["d"],
  outcome: "ELIMINATION",
};
const relationships = [
  { id: "ab", a: "a", b: "b", type: "Rivali", strength: 64, history: ["Relazione iniziale"] },
  { id: "ac", a: "a", b: "c", type: "Nemiche", strength: 72, history: ["Relazione iniziale", "Episodio 1: Aurora conquista la vittoria proprio mentre Cleo vacilla."] },
  { id: "bd", a: "b", b: "d", type: "Amiche", strength: 58, history: ["Relazione iniziale"] },
];

const first = buildEpisodeNarrative({
  episodeNumber: 1,
  challenge: "Design",
  activeQueenIds: ["a", "b", "c", "d"],
  queens,
  previousEpisodes: [],
  relationships,
  miniChallenge: "Reading challenge",
  miniChallengeWinnerId: "b",
  miniReward: "Un vantaggio nella scelta dell'ordine",
  rng: () => 0.2,
});
assert.equal(first.recap, null, "la prima puntata non deve inventare un recap");
assert.ok(¶»§q«^