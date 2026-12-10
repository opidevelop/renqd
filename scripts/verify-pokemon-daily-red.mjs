import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { createDailyRedBattle, chooseDailyRedAiMove, DAILY_RED_TRAINERS, getDailyRedTrainerById, getDailyRedTrainerOptions, getDailyRedTrainerSpriteKey } from "../lib/pokemon/daily-red-engine.ts";

for (let day = 1; day <= 8; day += 1) {
  const date = "2026-12-" + String(day).padStart(2, "0");
  const { battle, trainer } = createDailyRedBattle(date);
  assert.equal(battle.p1.pokemon.length, 6, "player team must contain six Pokémon");
  assert.equal(battle.p2.pokemon.length, 6, "opponent team must contain six Pokémon");
  assert.equal(battle.p2.name, trainer.name);
  assert.equal(battle.p1.requestState, "move", "team preview must be completed");
  assert.equal(battle.p2.requestState, "move", "opponent team preview must be completed");
  for (const side of [battle.p1, battle.p2]) {
    assert.ok(side.active[0], "both sides must have an active Pokémon");
    assert.equal(typeof side.active[0].getMoveRequestData, "function", "active Pokémon must expose the simulator move-request API");
  }
  const playerMoves = battle.p1.activeRequest?.active?.[0]?.moves ?? [];
  assert.ok(playerMoves.length > 0, "player must receive legal moves");
  assert.ok(battle.p1.activeRequest?.active?.[0]?.canTerastallize, "player must have Terastallization available");
  for (let turn = 0; turn < 5 && !battle.ended; turn += 1) {
    if (battle.p1.requestState === "switch") {
      const next = battle.p1.pokemon.findIndex((pokemon) => pokemon.hp > 0 && !pokemon.isActive);
      if (next >= 0) battle.choose("p1", "switch " + (next + 1));
    } else if (battle.p1.requestState === "move") {
      battle.choose("p1", "move 1");
    }
    const aiMove = chooseDailyRedAiMove(battle, trainer);
    if (aiMove) battle.choose("p2", aiMove);
  }
  assert.ok(battle.turn >= 1, "battle turn must advance");
  const restored = Battle.fromJSON(battle.toJSON());
  assert.equal(restored.turn, battle.turn, "battle state must survive serialization");
  assert.equal(restored.p1.pokemon.length, 6, "serialized battle must retain the full team");
  assert.equal(typeof restored.p1.active[0]?.getMoveRequestData, "function", "restored active Pokémon must retain simulator methods");
  if (restored.p1.requestState === "move") {
    restored.choose("p1", "move 1");
    const restoredAiMove = chooseDailyRedAiMove(restored, trainer);
    if (restoredAiMove) restored.choose("p2", restoredAiMove);
  }
  const payload = { userId: "00000000-0000-0000-0000-000000000001", date, trainerId: trainer.id, battle: battle.toJSON(), attemptRecorded: false };
  const signedBodyLength = Buffer.from(JSON.stringify(payload)).toString("base64url").length + 44;
  assert.ok(signedBodyLength < 60000, "signed resumable state must fit the Supabase progress RPC limit");
}
assert.equal(DAILY_RED_TRAINERS.length, 8);
assert.equal(getDailyRedTrainerOptions().length, DAILY_RED_TRAINERS.length);
for (const trainer of DAILY_RED_TRAINERS) {
  const selected = createDailyRedBattle("2026-12-10", trainer.id);
  assert.equal(selected.trainer.id, trainer.id, "selected opponent must be respected");
  assert.equal(selected.battle.p2.name, trainer.name, "opponent team must match the selected champion");
  assert.equal(getDailyRedTrainerById(trainer.id)?.id, trainer.id);
}
assert.equal(getDailyRedTrainerSpriteKey("lucinda"), "dawn");
assert.equal(getDailyRedTrainerSpriteKey("camelia"), "elesa");
console.log("Daily Red Gen 9 simulator and opponent selection checks passed.");
