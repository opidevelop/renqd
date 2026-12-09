import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createDokuState,
  generateDokuPuzzle,
  matchesDokuCategory,
  submitDokuAnswer,
} from "../lib/pokemon/native-games.ts";

const catalog = JSON.parse(readFileSync(new URL("../public/data/pokemon/catalog.json", import.meta.url), "utf8"));
const first = generateDokuPuzzle(catalog, "2026-12-09");
const repeat = generateDokuPuzzle(catalog, "2026-12-09");
assert.deepEqual(first, repeat, "Daily puzzle must be deterministic");
assert.equal(first.rows.length, 3);
assert.equal(first.columns.length, 3);

for (const row of first.rows) {
  for (const column of first.columns) {
    const hasCandidate = catalog.species.some((species) =>
      [null, ...species.forms, ...species.megaForms].some((form) =>
        matchesDokuCategory(species, form, row.id) &&
        matchesDokuCategory(species, form, column.id),
      ),
    );
    assert.ok(hasCandidate, `Empty Doku cell: ${row.id} × ${column.id}`);
  }
}

const puzzle = first;
let state = createDokuState();
const targetSpecies = catalog.species.find((species) =>
  [null, ...species.forms, ...species.megaForms].some((form) =>
    matchesDokuCategory(species, form, puzzle.rows[0].id) &&
    matchesDokuCategory(species, form, puzzle.columns[0].id),
  ),
);
assert.ok(targetSpecies, "First cell needs at least one answer");
const targetForm = [null, ...targetSpecies.forms, ...targetSpecies.megaForms].find((form) =>
  matchesDokuCategory(targetSpecies, form, puzzle.rows[0].id) &&
  matchesDokuCategory(targetSpecies, form, puzzle.columns[0].id),
);
const accepted = submitDokuAnswer(catalog, puzzle, state, 0, 0, {
  speciesId: targetSpecies.id, formId: targetForm?.id ?? null,
});
assert.equal(accepted.correct, true);
state = accepted.state;
const duplicate = submitDokuAnswer(catalog, puzzle, state, 0, 1, {
  speciesId: targetSpecies.id, formId: targetForm?.id ?? null,
});
assert.equal(duplicate.reason, "DUPLICATE");
assert.equal(duplicate.state.attemptsUsed, state.attemptsUsed);

const wrongSpecies = catalog.species.find((species) =>
  ![null, ...species.forms, ...species.megaForms].some((form) =>
    matchesDokuCategory(species, form, puzzle.rows[1].id) &&
    matchesDokuCategory(species, form, puzzle.columns[1].id),
  ),
);
assert.ok(wrongSpecies, "Need a wrong answer for a generated cell");
state = createDokuState();
for (let index = 0; index < 9; index++) {
  state = submitDokuAnswer(catalog, puzzle, state, 1, 1, {
    speciesId: wrongSpecies.id, formId: null,
  }).state;
}
assert.equal(state.attemptsUsed, 9);
assert.equal(state.mistakes, 9);
assert.equal(state.status, "LOST");
assert.equal(Object.keys(state.answers).length, 0);

console.log(JSON.stringify({ valid: true, rows: first.rows.map((item) => item.id), columns: first.columns.map((item) => item.id) }));
