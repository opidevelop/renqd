import type { PokemonCatalog } from "@/lib/pokemon/catalog";

export type ConnectionsGroup = { id: string; label: string; speciesIds: number[] };
export type ConnectionsPuzzle = {
  challengeDate: string;
  puzzleVersion: number;
  tiles: number[];
  groups: ConnectionsGroup[];
};
export type ConnectionsState = {
  solvedGroupIds: string[];
  mistakes: number;
  hintsUsed: number;
  hintedSpeciesIds: number[];
  status: "IN_PROGRESS" | "WON" | "LOST";
};

const GROUP_BANK: ConnectionsGroup[] = [
  { id: "eeveelutions", label: "Evoluzioni di Eevee", speciesIds: [134, 135, 136, 196] },
  { id: "king-name", label: "Hanno “king” nel nome inglese", speciesIds: [99, 119, 199, 230] },
  { id: "kanto-fossils", label: "Fossili della regione di Kanto", speciesIds: [138, 139, 140, 141] },
  { id: "johto-babies", label: "Pokémon baby introdotti in Johto", speciesIds: [172, 173, 174, 175] },
  { id: "regi-titans", label: "I quattro Regi", speciesIds: [377, 378, 379, 486] },
  { id: "swords-justice", label: "Spade della Giustizia", speciesIds: [638, 639, 640, 647] },
  { id: "ultra-beasts", label: "Ultra Creature", speciesIds: [793, 794, 795, 796] },
];

function seedHash(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function randomFromSeed(seed: number): () => number {
  let state = seed || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

function isUnambiguousGroupSet(groups: ConnectionsGroup[], tiles: number[]): boolean {
  const tileSet = new Set(tiles);
  const candidates = GROUP_BANK.filter((group) => group.speciesIds.every((id) => tileSet.has(id)));
  let solutions = 0;
  const visit = (remaining: Set<number>, start: number) => {
    if (remaining.size === 0) {
      solutions++;
      return;
    }
    if (solutions > 1) return;
    for (let index = start; index < candidates.length; index++) {
      const group = candidates[index];
      if (group.speciesIds.every((id) => remaining.has(id))) {
        const next = new Set(remaining);
        group.speciesIds.forEach((id) => next.delete(id));
        visit(next, index + 1);
      }
    }
  };
  visit(new Set(tiles), 0);
  return solutions === 1 && groups.length === 4;
}

/** Curated, mutually exclusive groups make daily puzzles reproducible and mechanically unambiguous. */
export function generateConnectionsPuzzle(
  catalog: PokemonCatalog,
  challengeDate: string,
  trainingSeed?: string,
): ConnectionsPuzzle {
  const random = randomFromSeed(seedHash(
    trainingSeed ? `renqd-connections-training:${trainingSeed}` : `renqd-connections-v1:${challengeDate}`,
  ));
  for (let attempt = 0; attempt < 100; attempt++) {
    const groups = shuffled(GROUP_BANK, random).slice(0, 4);
    const tiles = shuffled(groups.flatMap((group) => group.speciesIds), random);
    const allExist = tiles.every((id) => catalog.species.some((species) => species.id === id));
    if (allExist && isUnambiguousGroupSet(groups, tiles)) {
      return { challengeDate, puzzleVersion: 1, tiles, groups };
    }
  }
  throw new Error("Impossibile generare un puzzle Connections non ambiguo.");
}

export function createConnectionsState(): ConnectionsState {
  return { solvedGroupIds: [], mistakes: 0, hintsUsed: 0, hintedSpeciesIds: [], status: "IN_PROGRESS" };
}

export function submitConnectionsGuess(
  puzzle: ConnectionsPuzzle,
  state: ConnectionsState,
  selectedSpeciesIds: number[],
): { state: ConnectionsState; correct: boolean; solvedGroup?: ConnectionsGroup } {
  if (state.status !== "IN_PROGRESS" || selectedSpeciesIds.length !== 4 ||
      new Set(selectedSpeciesIds).size !== 4 ||
      selectedSpeciesIds.some((id) => !puzzle.tiles.includes(id))) {
    return { state, correct: false };
  }
  const solvedGroup = puzzle.groups.find((group) =>
    !state.solvedGroupIds.includes(group.id) &&
    group.speciesIds.every((id) => selectedSpeciesIds.includes(id)),
  );
  if (!solvedGroup) {
    const mistakes = state.mistakes + 1;
    return {
      correct: false,
      state: { ...state, mistakes, status: mistakes >= 8 ? "LOST" : "IN_PROGRESS" },
    };
  }
  const solvedGroupIds = [...state.solvedGroupIds, solvedGroup.id];
  return {
    correct: true,
    solvedGroup,
    state: {
      ...state, solvedGroupIds,
      status: solvedGroupIds.length === 4 ? "WON" : "IN_PROGRESS",
    },
  };
}

export function useConnectionsHint(
  puzzle: ConnectionsPuzzle,
  state: ConnectionsState,
  hintSeed: string,
): { state: ConnectionsState; speciesId: number | null } {
  if (state.status !== "IN_PROGRESS") return { state, speciesId: null };
  const unsolved = puzzle.groups.filter((group) => !state.solvedGroupIds.includes(group.id));
  const candidates = unsolved.flatMap((group) =>
    group.speciesIds.filter((id) => !state.hintedSpeciesIds.includes(id)),
  );
  if (!candidates.length) return { state, speciesId: null };
  const random = randomFromSeed(seedHash(`hint:${hintSeed}:${state.hintsUsed}`));
  const speciesId = candidates[Math.floor(random() * candidates.length)];
  return {
    speciesId,
    state: {
      ...state, hintsUsed: state.hintsUsed + 1,
      hintedSpeciesIds: [...state.hintedSpeciesIds, speciesId],
    },
  };
}

/** A completed puzzle always yields 80–100 EXP; the first four mistakes are free. */
export function scoreConnectionsCompletion(state: ConnectionsState): number {
  if (state.status !== "WON") return 0;
  return Math.max(80, 100 - Math.max(0, state.mistakes - 4) * 5);
}

export function getConnectionsArchiveDates(challengeDate: string): string[] {
  const [year, month, day] = challengeDate.split("-").map(Number);
  const base = new Date(Date.UTC(year, month - 1, day));
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(base);
    date.setUTCDate(base.getUTCDate() - index);
    return date.toISOString().slice(0, 10);
  });
}
