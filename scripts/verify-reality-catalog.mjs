import assert from "node:assert/strict";
import {
  extractRealitySeasonNumber,
  isRelevantPageTitle,
  normalizeRealityText,
  parseRealityContestantsFromHtml,
  seasonPageTitleCandidates,
  sectionIsContestants,
} from "../lib/catalog/reality-sources.ts";

const show = "Grande Fratello VIP";
assert.equal(sectionIsContestants("Naufraghi"), true);
assert.equal(sectionIsContestants("Concorrenti"), true);
assert.equal(sectionIsContestants("Opinionisti"), false);
const seasonOneHtml = [
  '<table class="wikitable sortable">',
  "<tr><th>Concorrente</th><th>Stato</th><th>Altri reality</th></tr>",
  '<tr><td><a href="/wiki/Alessia_Macari">Alessia Macari</a></td><td>Vincitrice</td><td><a href="/wiki/4_Elements_Challenge">4 Elements Challenge</a></td></tr>',
  '<tr><td><a href="/wiki/Gabriele_Rossi">Gabriele Rossi</a></td><td>Finalista</td><td>—</td></tr>',
  "</table>",
].join("");
const seasonSixHtml = [
  '<table class="wikitable">',
  "<tr><th>Nome</th><th>Ingresso</th><th>Uscita</th></tr>",
  '<tr><td><a href="/wiki/Jessica_Hail%C3%A9_Selassi%C3%A9">Jessica</a></td><td>Giorno 1</td><td>Vincitrice</td></tr>',
  '<tr><td><a href="/wiki/Davide_Silvestri">Davide</a></td><td>Giorno 5</td><td>Finalista</td></tr>',
  '<tr><td><a href="/wiki/Gherardo_Gaetani">Barù</a></td><td>Giorno 99</td><td>Finalista</td></tr>',
  "</table>",
].join("");

const seasonOne = parseRealityContestantsFromHtml(
  seasonOneHtml,
  show,
  "wikipedia",
  "https://it.wikipedia.org/wiki/Grande_Fratello_VIP",
  1,
);
assert.deepEqual(seasonOne.map((person) => person.title), ["Alessia Macari", "Gabriele Rossi"]);
assert.equal(seasonOne[0].seasonNumbers[0], 1);
assert.equal(seasonOne[0].sourceProvider, "wikipedia");
assert.equal(seasonOne[0].sourceUrl, "https://it.wikipedia.org/wiki/Grande_Fratello_VIP");

const imageColumnHtml = [
  '<table class="wikitable">',
  "<tr><th>Concorrente</th><th>Età</th><th>Professione</th></tr>",
  '<tr><td></td><td><a href="/wiki/Alessia_Macari">Alessia Macari</a></td><td>Showgirl</td></tr>',
  '<tr><td>14</td><td><a href="/wiki/Gabriele_Rossi">Gabriele Rossi</a></td><td>Attore</td></tr>',
  '<tr><td></td><td>Alessia Macari</td><td><a href="/wiki/4_Elements_Challenge">4 Elements Challenge</a></td></tr>',
  "</table>",
].join("");
const shiftedNameColumn = parseRealityContestantsFromHtml(
  imageColumnHtml,
  show,
  "wikipedia",
  "https://it.wikipedia.org/wiki/Grande_Fratello_VIP",
  1,
);
assert.deepEqual(
  shiftedNameColumn.map((person) => person.title),
  ["Alessia Macari", "Gabriele Rossi"],
  "empty image cells and numeric ranks before the contestant name must not hide the participant",
);

const seasonSix = parseRealityContestantsFromHtml(
  seasonSixHtml,
  show,
  "wikipedia",
  "https://it.wikipedia.org/wiki/Grande_Fratello_VIP",
  6,
);
assert.deepEqual(seasonSix.map((person) => person.title), [
  "Jessica Hailé Selassié",
  "Davide Silvestri",
  "Gherardo Gaetani",
]);
assert.equal(seasonSix[0].subtitle, "Grande Fratello VIP · Stagione 6");

// Returning contestants keep one stable identity across seasons.
const returningContestantSeasonOne = parseRealityContestantsFromHtml(
  '<table class="wikitable"><tr><th>Concorrente</th></tr><tr><td><a href="/wiki/Valeria_Marini">Valeria</a></td></tr></table>',
  show,
  "wikipedia",
  "https://it.wikipedia.org/wiki/Grande_Fratello_VIP",
  1,
)[0];
const returningContestantSeasonSeven = parseRealityContestantsFromHtml(
  '<table class="wikitable"><tr><th>Concorrente</th></tr><tr><td><a href="/wiki/Valeria_Marini">Valeria</a></td></tr></table>',
  show,
  "wikipedia",
  "https://it.wikipedia.org/wiki/Grande_Fratello_VIP",
  7,
)[0];
assert.equal(returningContestantSeasonOne.id, returningContestantSeasonSeven.id);
assert.equal(normalizeRealityText("Jessica Hailé Selassié"), "jessica haile selassie");

// A page about contestants on other reality series must never be treated as this show's cast.
assert.equal(
  isRelevantPageTitle(
    "List of Contestants Appearing on Other Reality Series/4 Elements Challenge",
    show,
  ),
  false,
);
assert.equal(isRelevantPageTitle("Grande Fratello VIP (sesta edizione)", show, 6), true);
assert.equal(isRelevantPageTitle("Grande Fratello VIP (settima edizione)", show, 6), false);
assert.equal(isRelevantPageTitle("Grande Fratello VIP (nona edizione)", show), true);
assert.equal(isRelevantPageTitle("Grande Fratello VIP (prima edizione)", show), true);
assert.deepEqual(seasonPageTitleCandidates(show, 1).slice(0, 2), [
  "Grande Fratello VIP (prima edizione)",
  "Grande Fratello VIP (1ª edizione)",
]);
assert.equal(
  isRelevantPageTitle("Grande Fratello VIP (sesta edizione)", show, 6),
  true,
  "season mode must accept the exact edition page",
);
assert.equal(
  isRelevantPageTitle("Grande Fratello VIP (settima edizione)", show, 6),
  false,
  "season mode must reject a different edition page",
);

// Season numbers are read from the edition heading, not from its broadcast years.
assert.equal(extractRealitySeasonNumber("Grande Fratello VIP 6 (2021-2022)", show), 6);
assert.equal(extractRealitySeasonNumber("Grande Fratello VIP (sesta edizione)", show), 6);
assert.equal(extractRealitySeasonNumber("Grande Fratello VIP 2021-2022", show), null);
assert.equal(extractRealitySeasonNumber("Grande Fratello VIP (settima edizione)", show), 7);

console.log("Reality TV catalog parser: all checks passed.");

const isolaHtml = [
  '<table class="wikitable sortable">',
  "<tr><th>Naufrago</th><th>Esito</th></tr>",
  '<tr><td><a href="/wiki/Alessandro_Cecchi_Paone">Alessandro Cecchi Paone</a></td><td>Eliminato</td></tr>',
  '<tr><td><a href="/wiki/Marco_Mazzoli">Marco Mazzoli</a></td><td>Vincitore</td></tr>',
  "</table>",
].join("");
const naufraghi = parseRealityContestantsFromHtml(
  isolaHtml,
  "L'isola dei famosi",
  "wikipedia",
  "https://it.wikipedia.org/wiki/L%27isola_dei_famosi",
  1,
);
assert.deepEqual(naufraghi.map((person) => person.title), [
  "Alessandro Cecchi Paone",
  "Marco Mazzoli",
]);
