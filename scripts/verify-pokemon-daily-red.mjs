import assert from "node:assert/strict";
import { createDailyRedBattle, chooseDailyRedAiMove, DAILY_RED_TRAINERS } from "../lib/pokemon/daily-red-engine.ts";

for (let day = 1; day <= 8; day += 1) {
  const date = "2026-12-" + String(day).padStart(2, "0");
  const { battle, trainer } = createDailyRedBattle(date);
  assert.equal(battle.p1.pokemon.length, 6, "player team must contain six Pokémon");
  assert.equal(battle.p2.pokemon.length, 6, "opponent team must contain six Pokémon");
  assert.equal(battle.p2.name, trainer.name);
  assert.equal(battle.p1.requestState, "move", "team preview must be completed");
  const playerMoves = battle.p1.activeRequest?.active?.[0]?.moves ?? [];
  assert.ok(playerMoves.length > 0, "player must receive legal moves");
  battle.choose("p1", "move 1");
  const aiMove = chooseDailyRedAiMove(battle, trainer);
  if (aiMove) battle.choose("p2", aiMove);
  assert.ok(battle.turn >= 1, "battle turn must advance");
}
assert.equal(DAILY_RED_TRAINERS.length, 8);
console.log("Daily Red Gen 9 simulator checks passed.");
