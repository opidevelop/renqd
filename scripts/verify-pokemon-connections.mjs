import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createConnectionsState,
  generateConnectionsPuzzle,
  getConnectionsArchiveDates,
  scoreConnectionsCompletion,
  submitConnectionsGuess,
  useConnectionsHint,
} from "../lib/pokemon/native-connections.ts";

const catalog = JSON.parse(readFileSync(new URL("../public/data/pokemon/catalog.json", import.meta.url), "utf8"));
const puzzle = generateConnectionsPuzzle(catalog, "2026-12-09");
assert.deepEqual(puzzle, generateConnectionsPuzzle(catalog, "2026-12-09"));
assert.equal(puzzle.tiles.length, 16);
assert.equal(new Set(puzzle.tiles).size, 16);
assert.equal(puzzle.groups.length, 4);
assert.ok(puzzle.groups.every((group) => group.speciesIds.length === 4));
assert.equal(puzzle.groups.flatMap((group) => group.speciesIds).sort((a,b)=>a-b).join(","), [...puzzle.tiles].sort((a,b)=>a-b).join(","));

let state = createConnectionsState();
const hint = useConnectionsHint(puzzle, state, "test");
assert.ok(hint.speciesId && puzzle.tiles.includes(hint.speciesId));
assert.equal(hint.state.hintsUsed, 1);
state = hint.state;

const wrongGuess = [...puzzle.groups[0].speciesIds.slice(0, 3), puzzle.groups[1].speciesIds[0]];
for (let index = 0; index < 8; index++) {
  state = submitConnectionsGuess(puzzle, state, wrongGuess).state;
}
assert.equal(state.mistakes, 8);
assert.equal(state.status, "LOST");
assert.equal(scoreConnectionsCompletion(state), 0);

state = createConnectionsState();
for (const group of puzzle.groups) {
  const result = submitConnectionsGuess(puzzle, state, group.speciesIds);
  assert.equal(result.correct, true);
  state = result.state;
}
assert.equal(state.status, "WON");
assert.equal(scoreConnectionsCompletion(state), 100);

const archive = getConnectionsArchiveDates("2026-12-09");
assert.equal(archive.length, 7);
assert.equal(archive[0], "2026-12-09");
assert.equal(archive[6], "2026-12-03");

console.log(JSON.stringify({ valid: true, groups: puzzle.groups.map((group) => group.id), archive }));
