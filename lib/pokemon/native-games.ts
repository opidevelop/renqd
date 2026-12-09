import type { PokemonCatalog, PokemonForm, PokemonSpecies } from "@/lib/pokemon/catalog";

export type NativeGameMode = "DOKU" | "CONNECTIONS" | "DAILY_RED";
export type PokemonChoice = { speciesId: number; formId: number | null };
export type DokuCategoryId =
  | `type:${string}`
  | `generation:${number}`
  | `region:${string}`
  | "form:alternate"
  | "form:mega"
  | "special:legendary"
  | "special:mythical";

export type DokuCategory = { id: DokuCategoryId; label: string };
export type DokuPuzzle = {
  challengeDate: string;
  rows: DokuCategory[];
  columns: DokuCategory[];
  puzzleVersion: number;
};

export type DokuState = {
  answers: Record<string, PokemonChoice>;
  usedSpeciesIds: number[];
  attemptsUsed: number;
  mistakes: number;
  status: "IN_PROGRESS" | "WON" | "LOST";
};

const TYPE_NAMES: Record<string, string> = {
  normal: "Normale", fire: "Fuoco", water: "Acqua", electric: "Elettro",
  grass: "Erba", ice: "Ghiaccio", fighting: "Lotta", poison: "Veleno",
  ground: "Terra", flying: "Volante", psychic: "Psico", bug: "Coleottero",
  rock: "Roccia", ghost: "Spettro", dragon: "Drago", dark: "Buio",
  steel: "Acciaio", fairy: "Folletto",
};
const REGION_BY_GENERATION: Record<number, string> = {
  1: "Kanto", 2: "Johto", 3: "Hoenn", 4: "Sinnoh", 5: "Unima",
  6: "Kalos", 7: "Alola", 8: "Galar", 9: "Paldea",
};

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed: number): () => number {
  let state = seed || 0x6d2b79f5;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(values: T[], random: () => number): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

export function getOfficialPokemonChoices(species: PokemonSpecies[]): PokemonChoice[] {
  return species.flatMap((entry) => [
    { speciesId: entry.id, formId: null },
    ...entry.forms.map((form) => ({ speciesId: entry.id, formId: form.id })),
    ...entry.megaForms.map((form) => ({ speciesId: entry.id, formId: form.id })),
  ]);
}

function getForm(species: PokemonSpecies, formId: number | null): PokemonForm | null {
  if (formId === null) return null;
  return [...species.forms, ...species.megaForms].find((form) => form.id === formId) ?? null;
}

export function matchesDokuCategory(
  species: PokemonSpecies,
  form: PokemonForm | null,
  categoryId: DokuCategoryId,
): boolean {
  if (categoryId.startsWith("type:")) {
    const type = categoryId.slice(5);
    return (form?.types ?? species.types).includes(type);
  }
  if (categoryId.startsWith("generation:")) {
    return species.generation === Number(categoryId.slice(11));
  }
  if (categoryId.startsWith("region:")) {
    return REGION_BY_GENERATION[species.generation] === categoryId.slice(7);
  }
  if (categoryId === "form:alternate") return species.forms.length > 0 || species.megaForms.length > 0;
  if (categoryId === "form:mega") return Boolean(form?.isMega) || species.megaForms.length > 0 && form?.isDefault === false;
  if (categoryId === "special:legendary") return species.isLegendary;
  if (categoryId === "special:mythical") return species.isMythical;
  return false;
}

function categoryPool(): DokuCategory[] {
  const types = Object.entries(TYPE_NAMES).map(([type, label]) => ({
    id: `type:${type}` as DokuCategoryId, label: `Tipo ${label}`,
  }));
  const generations = Object.entries(REGION_BY_GENERATION).flatMap(([generation, region]) => [
    { id: `generation:${generation}` as DokuCategoryId, label: `Generazione ${generation}` },
    { id: `region:${region}` as DokuCategoryId, label: region },
  ]);
  return [
    ...types,
    ...generations,
    { id: "form:alternate", label: "Forme alternative" },
    { id: "form:mega", label: "Mega Evoluzioni" },
    { id: "special:legendary", label: "Pokémon leggendari" },
    { id: "special:mythical", label: "Pokémon misteriosi" },
  ];
}

function cellHasCandidates(
  species: PokemonSpecies[],
  row: DokuCategory,
  column: DokuCategory,
): boolean {
  return species.some((entry) => {
    const forms = [null, ...entry.forms, ...entry.megaForms] as (PokemonForm | null)[];
    return forms.some((form) =>
      matchesDokuCategory(entry, form, row.id) &&
      matchesDokuCategory(entry, form, column.id),
    );
  });
}

/** Stable per Rome calendar date: every player receives the same 3×3 puzzle. */
export function generateDokuPuzzle(catalog: PokemonCatalog, challengeDate: string): DokuPuzzle {
  const random = seededRandom(hashSeed(`renqd-doku-v1:${challengeDate}`));
  const candidates = shuffle(categoryPool(), random);
  for (let attempt = 0; attempt < 1600; attempt++) {
    const rows = shuffle(candidates, random).slice(0, 3);
    const columns = shuffle(candidates, random).slice(3, 6);
    if (new Set(rows.map((item) => item.id)).size !== 3 ||
        new Set(columns.map((item) => item.id)).size !== 3) continue;
    if (rows.every((row) => columns.every((column) =>
      cellHasCandidates(catalog.species, row, column),
    ))) {
      return { challengeDate, rows, columns, puzzleVersion: 1 };
    }
  }
  throw new Error("Impossibile generare una griglia Pokedoku valida per la data richiesta.");
}

export function createDokuState(): DokuState {
  return { answers: {}, usedSpeciesIds: [], attemptsUsed: 0, mistakes: 0, status: "IN_PROGRESS" };
}

export function submitDokuAnswer(
  catalog: PokemonCatalog,
  puzzle: DokuPuzzle,
  state: DokuState,
  rowIndex: number,
  columnIndex: number,
  choice: PokemonChoice,
): { state: DokuState; correct: boolean; reason?: "INVALID_CELL" | "DUPLICATE" | "NOT_FOUND" | "WRONG" } {
  if (state.status !== "IN_PROGRESS" || rowIndex < 0 || rowIndex > 2 || columnIndex < 0 || columnIndex > 2 ||
      state.answers[`${rowIndex}-${columnIndex}`]) {
    return { state, correct: false, reason: "INVALID_CELL" };
  }
  if (state.usedSpeciesIds.includes(choice.speciesId)) {
    return { state, correct: false, reason: "DUPLICATE" };
  }
  const species = catalog.species.find((entry) => entry.id === choice.speciesId);
  if (!species) return { state, correct: false, reason: "NOT_FOUND" };
  const form = getForm(species, choice.formId);
  if (choice.formId !== null && !form) return { state, correct: false, reason: "NOT_FOUND" };
  const correct = matchesDokuCategory(species, form, puzzle.rows[rowIndex].id) &&
    matchesDokuCategory(species, form, puzzle.columns[columnIndex].id);
  const attemptsUsed = state.attemptsUsed + 1;
  if (!correct) {
    return {
      correct: false,
      reason: "WRONG",
      state: {
        ...state, attemptsUsed, mistakes: state.mistakes + 1,
        status: attemptsUsed >= 9 ? "LOST" : "IN_PROGRESS",
      },
    };
  }
  const answers = { ...state.answers, [`${rowIndex}-${columnIndex}`]: choice };
  const usedSpeciesIds = [...state.usedSpeciesIds, choice.speciesId];
  const won = Object.keys(answers).length === 9;
  return {
    correct: true,
    state: { ...state, answers, usedSpeciesIds, attemptsUsed, status: won ? "WON" : "IN_PROGRESS" },
  };
}

/** Popularity is supplied by a separately versioned external usage snapshot, never Renqd user data. */
export function scoreDokuCompletion(
  state: DokuState,
  popularityRankBySpeciesId: Record<number, number>,
  popularitySnapshotSize: number,
): number {
  if (state.status !== "WON") return 0;
  if (popularitySnapshotSize < 1) return 80;
  const ranks = Object.values(state.answers).map((choice) =>
    popularityRankBySpeciesId[choice.speciesId] ?? popularitySnapshotSize,
  );
  const rarity = ranks.reduce((sum, rank) =>
    sum + Math.max(0, Math.min(1, (rank - 1) / popularitySnapshotSize)), 0,
  ) / Math.max(1, ranks.length);
  const accuracy = Math.max(0, 1 - state.mistakes / 9);
  return Math.max(80, Math.min(100, 80 + Math.round(20 * rarity * accuracy)));
}
