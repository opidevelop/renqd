import { normalizePokemonName } from "@/lib/pokemon/catalog";

export type PokemonSpellingCandidate = { id: number; name: string };

function distanceMatrix(a: string, b: string) {
  const matrix = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        matrix[i][j] = Math.min(matrix[i][j], matrix[i - 2][j - 2] + 1);
      }
    }
  }
  return matrix;
}

export function findPokemonSpellingSuggestion<T extends PokemonSpellingCandidate>(
  input: string,
  candidates: readonly T[],
): T | null {
  const normalizedInput = normalizePokemonName(input);
  if (normalizedInput.length < 3) return null;
  const matches = candidates.map(candidate => {
    const normalizedName = normalizePokemonName(candidate.name);
    return { candidate, distance: distanceMatrix(normalizedInput, normalizedName)[normalizedInput.length][normalizedName.length], length: Math.max(normalizedInput.length, normalizedName.length) };
  }).sort((a, b) => a.distance - b.distance || a.candidate.name.localeCompare(b.candidate.name));
  const best = matches[0];
  if (!best || best.distance === 0) return null;
  const threshold = best.length >= 8 ? 3 : best.length >= 5 ? 2 : 1;
  if (best.distance > threshold || (matches[1] && matches[1].distance === best.distance)) return null;
  return best.candidate;
}

export function getPokemonSpellingDiff(input: string, target: string) {
  const a = normalizePokemonName(input);
  const b = normalizePokemonName(target);
  const matrix = distanceMatrix(a, b);
  const changedNormalized = new Set<number>();
  const extra: string[] = [];
  let i = a.length;
  let j = b.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && matrix[i][j] === matrix[i - 1][j - 1]) {
      i--; j--; continue;
    }
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && matrix[i][j] === matrix[i - 2][j - 2] + 1) {
      changedNormalized.add(j - 1); changedNormalized.add(j - 2); i -= 2; j -= 2; continue;
    }
    if (i > 0 && j > 0 && matrix[i][j] === matrix[i - 1][j - 1] + 1) {
      changedNormalized.add(j - 1); i--; j--; continue;
    }
    if (j > 0 && matrix[i][j] === matrix[i][j - 1] + 1) {
      changedNormalized.add(j - 1); j--; continue;
    }
    if (i > 0) { extra.push(a[i - 1]); i--; continue; }
    if (j > 0) { changedNormalized.add(j - 1); j--; }
  }
  const normalizedPositions = Array.from(target).map((char, index) => ({ char, index }))
    .filter(item => /[a-z0-9]/i.test(item.char));
  const changedOriginal = new Set(Array.from(changedNormalized).map(index => normalizedPositions[index]?.index).filter((index): index is number => index !== undefined));
  return {
    segments: Array.from(target).map((char, index) => ({ char, changed: changedOriginal.has(index) })),
    extra: extra.reverse().join(""),
  };
}
