import assert from "node:assert/strict";
import { canonicalRealityTitle, extractFandomSeasonNumber, isAllowedRealityImageProvider, isReusableRealityImageLicense, mergeFandomContestants, parseFandomContestantsFromHtml, realityArtworkSeasonCandidates, realitySeasonNumbersFromContestants, realityWikipediaPageMatchesIdentity, wikidataArtworkMatchesTitle } from "../lib/catalog/reality-fandom.ts";
import { isFandomRealityCatalogEntity } from "../lib/catalog/registry.ts";
import {
  extractRealitySeasonNumber,
  getSeasonContentSections,
  isRelevantPageTitle,
  normalizeRealityText,
  parseRealityContestantsFromHtml,
  seasonPageTitleCandidates,
  sectionIsContestants,
} from "../lib/catalog/reality-sources.ts";

assert.equal(canonicalRealityTitle("isola"), "L'Isola dei Famosi");
assert.equal(canonicalRealityTitle("Isola dei Famosi"), "L'Isola dei Famosi");
assert.equal(canonicalRealityTitle("Grande Fratello VIP Italia"), "Grande Fratello VIP");
assert.equal(canonicalRealityTitle("Grande Fratello Italia"), "Grande Fratello");
assert.deepEqual(
  realitySeasonNumbersFromContestants([
    { seasonNumbers: [1, 2, 2] },
    { seasonNumbers: [3, 1] },
    { seasonNumbers: [] },
  ]),
  [1, 2, 3],
  "Wikipedia fallback seasons must be unique, sorted and positive",
);

assert.equal(wikidataArtworkMatchesTitle("Grande Fratello VIP", [], "Grande Fratello VIP"), true);
assert.equal(wikidataArtworkMatchesTitle("Big Brother", ["Grande Fratello VIP"], "Grande Fratello VIP"), true);
assert.equal(wikidataArtworkMatchesTitle("Grande Fratello", [], "Grande Fratello VIP"), false, "Wikidata artwork must match the exact show or an exact alias");
assert.equal(isFandomRealityCatalogEntity({ provider: "fandom" }, "film", "Reality TV - all"), true);
assert.equal(isFandomRealityCatalogEntity({ provider: "fandom" }, "film", "Reality TV - season"), true);
assert.equal(isFandomRealityCatalogEntity({ provider: "tmdb" }, "film", "Reality TV - all"), false);
assert.equal(isFandomRealityCatalogEntity({ provider: "fandom" }, "film", "Film"), false);
assert.equal(isAllowedRealityImageProvider("wikipedia"), true);
assert.equal(isAllowedRealityImageProvider("wikimedia-commons"), true);
assert.equal(isAllowedRealityImageProvider("fandom"), true, "Fandom is the explicit second-choice image source when Wikipedia has no page photo");
assert.equal(realityWikipediaPageMatchesIdentity("Alessia Macari", "Alessia Macari"), true);
assert.equal(realityWikipediaPageMatchesIdentity("Alessia Macari (attrice)", "Alessia Macari"), false, "title-only matching must not accept a similar biography");
assert.equal(realityWikipediaPageMatchesIdentity("A different title", "Alessia Macari", "Q123", "Q123"), true, "a matching Wikidata QID is authoritative across title variants");
assert.equal(realityWikipediaPageMatchesIdentity("Alessia Macari", "Alessia Macari", "Q123", "Q999"), false, "a same-name page with a different QID must be rejected");
assert.deepEqual(
  realityArtworkSeasonCandidates([
    "Grande Fratello 19",
    "Grande Fratello VIP 5",
    "Grande Fratello VIP 8",
    "Grande Fratello VIP 7",
  ], "Grande Fratello VIP").map(item => item.title),
  ["Grande Fratello VIP 8", "Grande Fratello VIP 7", "Grande Fratello VIP 5"],
  "VIP artwork fallback must use the newest matching VIP edition, never the standard Grande Fratello season",
);

const show = "Grande Fratello VIP";
assert.equal(extractFandomSeasonNumber("Grande Fratello VIP 1","Grande Fratello VIP"),1);
assert.equal(extractFandomSeasonNumber("Grande Fratello VIP 8","Grande Fratello VIP"),8);
assert.equal(extractFandomSeasonNumber("L'Isola dei Famosi 19","L'Isola dei Famosi"),19);
assert.equal(extractFandomSeasonNumber("The Traitors (Italy) Season 1","The Traitors (Italy)"),1);
assert.equal(extractFandomSeasonNumber("Grande Fratello VIP 2021-2022","Grande Fratello VIP"),null);

assert.equal(sectionIsContestants("Naufraghi"), true);
assert.equal(sectionIsContestants("Concorrenti"), true);
assert.equal(sectionIsContestants("Opinionisti"), false);
assert.deepEqual(
  getSeasonContentSections([
    { index: "1", line: "The Traitors Italia 1", level: 2 },
    { index: "2", line: "Ruoli e partecipanti", level: 3 },
    { index: "3", line: "Episodi", level: 3 },
  ], "1").map((section) => section.index),
  ["2", "3"],
  "season subsections must be inspected even when their headings are not hard-coded",
);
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

const statusOnlyHtml = [
  '<table class="wikitable">',
  "<tr><th>Player Status</th><th>Progress</th></tr>",
  '<tr><td><a href="/wiki/Eliminated">Eliminated</a></td><td>Week 4</td></tr>',
  "</table>",
].join("");
assert.deepEqual(
  parseFandomContestantsFromHtml(statusOnlyHtml, "Test Reality", "https://test.fandom.com/wiki/Test_Reality"),
  [],
  "status/statistics tables must not be interpreted as contestant rosters",
);
const multiNameHtml = [
  '<table class="wikitable">',
  "<tr><th>Player Status</th><th>Contestants</th></tr>",
  '<tr><td>Player Status:</td><td><a href="/wiki/Luciano_Micol_Onestini_Oriana_Sarah_Tavassi">Luciano, Micol, Onestini, Oriana, Sarah, &amp; Tavassi</a></td></tr>',
  "</table>",
].join("");
assert.deepEqual(
  parseFandomContestantsFromHtml(multiNameHtml, "Test Reality", "https://test.fandom.com/wiki/Test_Reality"),
  [],
  "a comma-separated list of people is not one contestant",
);
const mononymHtml = [
  '<table class="wikitable">',
  "<tr><th>Contestant</th><th>Status</th></tr>",
  '<tr><td><a href="/wiki/Arisa">Arisa</a></td><td>Winner</td></tr>',
  "</table>",
].join("");
assert.deepEqual(
  parseFandomContestantsFromHtml(mononymHtml, "Test Reality", "https://test.fandom.com/wiki/Test_Reality").map(person => person.title),
  ["Arisa"],
  "a stage name or one-word public name remains a valid contestant",
);
const mergedVarsi = mergeFandomContestants([
  { title: "Varsi", sourcePageTitle: "Varsi", sourceUrl: "https://test.fandom.com/wiki/Varsi", seasonNumbers: [1], canonicalPersonId: "wikidata:Q123" },
  { title: "Alessandro Varsi", sourcePageTitle: "Alessandro Varsi", sourceUrl: "https://test.fandom.com/wiki/Alessandro_Varsi", seasonNumbers: [2], canonicalPersonId: "wikidata:Q123" },
]);
assert.equal(mergedVarsi.length, 1, "same Wikidata identity must be merged across name variants");
assert.equal(mergedVarsi[0].title, "Alessandro Varsi", "the fuller canonical name is preferred");
assert.deepEqual(mergedVarsi[0].seasonNumbers, [1, 2], "season participation is preserved after merging");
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


// Structural roster detection: no fixed contestant header or column label is required.
const traitorsHtml = [
  '<table class="wikitable">',
  "<tr><th>Ruolo</th><th>Nome</th><th>Esito</th></tr>",
  '<tr><td>Traditore</td><td><a href="/wiki/Giuseppe_Giofr%C3%A8">Giuseppe Giofrè</a></td><td>Vincitore</td></tr>',
  '<tr><td>Leale</td><td><a href="/wiki/Giancarlo_Commare">Giancarlo Commare</a></td><td>Bandito</td></tr>',
  '<tr><td>Leale</td><td><a href="/wiki/Tess_Masazza">Tess Masazza</a></td><td>Bandita</td></tr>',
  "</table>",
].join("");
const traitors = parseRealityContestantsFromHtml(
  traitorsHtml,
  "The Traitors Italia",
  "wikipedia",
  "https://it.wikipedia.org/wiki/The_Traitors_Italia",
  1,
);
assert.deepEqual(traitors.map((person) => person.sourcePageTitle), [
  "Giuseppe Giofrè",
  "Giancarlo Commare",
  "Tess Masazza",
]);
assert.equal(traitors[0].seasonNumbers[0], 1);

// The same structural rule supports bullet lists with no roster heading.
const listRoster = parseRealityContestantsFromHtml(
  '<ul><li><a href="/wiki/Ada_Lovelace">Ada Lovelace</a></li><li><a href="/wiki/Grace_Hopper">Grace Hopper</a></li></ul>',
  "Test Reality",
  "wikipedia",
  "https://it.wikipedia.org/wiki/Test_Reality",
  2,
);
assert.deepEqual(listRoster.map((person) => person.sourcePageTitle), ["Ada Lovelace", "Grace Hopper"]);

const fandomRosterHtml = [
  '<table class="wikitable">',
  "<tr><th>Ruolo</th><th>Nome</th><th>Esito</th></tr>",
  '<tr><td>Traditore</td><td><a href="/wiki/Giuseppe_Giofre">Giuseppe Giofrè</a></td><td>Vincitore</td></tr>',
  '<tr><td>Leale</td><td><a href="/wiki/Giancarlo_Commare">Giancarlo Commare</a></td><td>Finalista</td></tr>',
  '<tr><td>Leale</td><td><a href="/wiki/Tess_Masazza">Tess Masazza</a></td><td>Finalista</td></tr>',
  '<tr><td>Notizia</td><td>COVID 19</td><td>2026</td></tr>',
  '<tr><td>Percentuale</td><td>Valeria 17%</td><td>2026</td></tr>',
  "</table>",
].join("");
const fandomTraitors = parseFandomContestantsFromHtml(
  fandomRosterHtml,
  "The Traitors Italia",
  "https://thetraitors.fandom.com/wiki/The_Traitors_Italia",
  2,
);
assert.deepEqual(fandomTraitors.map(person => person.sourcePageTitle), [
  "Giuseppe Giofre",
  "Giancarlo Commare",
  "Tess Masazza",
]);
assert.equal(fandomTraitors[0].title, "Giuseppe Giofrè", "display label should preserve the source's diacritic");
assert.deepEqual(fandomTraitors[0].seasonNumbers, [2]);
assert.equal(fandomTraitors[0].sourceUrl, "https://thetraitors.fandom.com/wiki/The_Traitors_Italia");



// Franchise matching must keep sibling editions distinct and ignore broadcast years.
assert.equal(extractFandomSeasonNumber("Grande Fratello VIP 8","Grande Fratello VIP"),8);
assert.equal(extractFandomSeasonNumber("Grande Fratello 19","Grande Fratello"),19);
assert.equal(extractFandomSeasonNumber("Grande Fratello VIP 8","Grande Fratello"),null);
assert.equal(extractFandomSeasonNumber("Grande Fratello VIP 2021-2022","Grande Fratello VIP"),null);
assert.equal(extractFandomSeasonNumber("The Traitors (Italy) Season 1","The Traitors Italia"),1);

// License classification remains available for attribution/reporting, but no longer filters Wikipedia or Fandom page photos.
assert.equal(isReusableRealityImageLicense("CC BY-SA 4.0"),true);
assert.equal(isReusableRealityImageLicense("CC0 1.0"),true);
assert.equal(isReusableRealityImageLicense("Public domain"),true);
assert.equal(isReusableRealityImageLicense("Fair use"),false);
assert.equal(isReusableRealityImageLicense("CC BY-NC-SA 4.0"),false);
assert.equal(isReusableRealityImageLicense("CC BY-ND 4.0"),false);
assert.equal(isReusableRealityImageLicense("Creative Commons Attribution-NonCommercial 4.0"),false);
assert.equal(isReusableRealityImageLicense("All rights reserved"),false);
