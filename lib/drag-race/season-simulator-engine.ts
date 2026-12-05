import { SOURCE_QUEEN_STATS } from "./source-queen-stats.ts";

export const SKILL_KEYS = ["acting", "comedy", "dance", "design", "improv", "runway", "lipsync"] as const;
export type SkillKey = (typeof SKILL_KEYS)[number];
export type QueenSkills = Record<SkillKey, number>;
export type SeasonFormat = "REGULAR" | "THAILAND" | "TEAMS" | "LIPSYNC_FOR_YOUR_LEGACY" | "LIPSYNC_ASSASSIN" | "ALL_WINNERS";
export type PremiereFormat = "NORMAL" | "NO_ELIMINATION" | "SLAYERS" | "LATE_ENTRY" | "DOUBLE" | "DOUBLE_NO_ELIMINATION" | "DOUBLE_TALENT_SHOW" | "DOUBLE_GIRL_GROUPS" | "PORKCHOP" | "RATE_A_QUEEN" | "UK3";
export type ReturningFormat = "NONE" | "CHOOSE" | "RANDOM" | "READING_IF" | "VOTE" | "CONJOINED_QUEENS" | "QUEENS_OF_COMEDY" | "REINAS_DE_LA_COMEDIA" | "KITTY_GIRL_GROUP" | "ATTENTION_GIRL_GROUP" | "LIP_SYNC_SMACKDOWN" | "LALAPARUZA" | "RANDOM_RETURN";
export type FinaleFormat = "TOP5" | "TOP4" | "TOP3" | "TOP2" | "TEAMS" | "LFTC" | "LFTF" | "JURY" | "RANDOM";
export type ChocolateMode = "RANDOM" | "CHOOSABLE";

export interface SeasonSimulatorConfig {
  premiereFormat: PremiereFormat;
  returningFormat: ReturningFormat;
  seasonFormat: SeasonFormat;
  finaleFormat: FinaleFormat;
  disableDouble: boolean;
  challengeRiggory: boolean;
  lipsyncRiggory: boolean;
  immunity: boolean;
  goldenBeaver: boolean;
  fameGames: boolean;
  lalaparuzaSmackdown: boolean;
  slayOff: boolean;
  reunionSmackdown: boolean;
  chocolateBar: boolean;
  chocolateMode: ChocolateMode;
  chocolateQueenId?: string | null;
  solidBackground: boolean;
}

export interface SimulatorQueen {
  id: string;
  name: string;
  aliases?: string[];
  skills?: Partial<QueenSkills>;
  favoritism?: number;
  unfavoritism?: number;
}

export interface QueenSkillResolution {
  skills: QueenSkills;
  source: "catalog-custom" | "myrainboww" | "balanced-fallback";
}

export type ChallengeKind =
  | "ACTING" | "ADVERT" | "ATTENTION_GIRL_GROUP" | "BALL" | "CHOREO" | "CONJOINED_MAKEOVER"
  | "DANCE" | "DESIGN" | "GIRL_GROUP" | "IMPROV" | "KITTY_GIRL_GROUP" | "MAKEOVER"
  | "MUSIC_VIDEO" | "POLITICAL_DEBATE" | "QUEENS_OF_COMEDY" | "LIPSYNC_SMACKDOWN" | "REINAS_DE_LA_COMEDIA"
  | "ROAST" | "RUMIX" | "RUNWAY" | "RUSICAL" | "SNATCH_GAME" | "SNATCH_GAME_OF_LOVE"
  | "STAND_UP" | "TALENT_SHOW" | "THE_BITCHELOR" | "THE_BOSSY_ROSSY_SHOW";

export interface ChallengeDefinition {
  kind: ChallengeKind;
  label: string;
  min: number;
  max: number;
  skills: SkillKey[];
  special?: boolean;
  noSeparateRunway?: boolean;
  maxPerSeason?: number;
}

export interface PerformanceScore {
  queenId: string;
  challengeScore: number;
  runwayScore: number;
  combinedScore: number;
}

export interface RankedEpisode {
  challenge: ChallengeDefinition;
  scores: PerformanceScore[];
  winnerIds: string[];
  highIds: string[];
  lowId: string | null;
  bottomIds: string[];
  safeIds: string[];
}

export interface ConfigIssue {
  code: string;
  message: string;
}

export const DEFAULT_QUEEN_SKILLS: QueenSkills = {
  acting: 8, comedy: 8, dance: 8, design: 8, improv: 8, runway: 8, lipsync: 8,
};

export function normalizeQueenName(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "").trim();
}

const sourceStatsByName = new Map<string, QueenSkills>(SOURCE_QUEEN_STATS.map((row) => [
  normalizeQueenName(row.name), {
    acting: row.acting, comedy: row.comedy, dance: row.dance, design: row.design,
    improv: row.improv, runway: row.runway, lipsync: row.lipsync,
  },
]));

export function resolveQueenSkills(name: string, customSkills?: Partial<QueenSkills>, aliases: string[] = []): QueenSkillResolution {
  if (customSkills && SKILL_KEYS.some((key) => Number.isFinite(customSkills[key]))) {
    return { skills: { ...DEFAULT_QUEEN_SKILLS, ...customSkills }, source: "catalog-custom" };
  }
  const source = [name, ...aliases].map((candidate) => sourceStatsByName.get(normalizeQueenName(candidate))).find(Boolean);
  return source
    ? { skills: source, source: "myrainboww" }
    : { skills: { ...DEFAULT_QUEEN_SKILLS }, source: "balanced-fallback" };
}

export const CHALLENGE_DEFINITIONS: ChallengeDefinition[] = [
  { kind: "ACTING", label: "Acting", min: 15, max: 35, skills: ["acting"], maxPerSeason: 3 },
  { kind: "ADVERT", label: "Advert", min: 25, max: 45, skills: ["comedy", "acting"], special: true, maxPerSeason: 3 },
  { kind: "ATTENTION_GIRL_GROUP", label: "Attention Girl Group", min: 25, max: 45, skills: ["dance", "improv", "comedy"], special: true, maxPerSeason: 1 },
  { kind: "BALL", label: "Ball", min: 25, max: 45, skills: ["design", "runway"], special: true, noSeparateRunway: true, maxPerSeason: 1 },
  { kind: "CHOREO", label: "Choreo", min: 25, max: 45, skills: ["dance", "improv"], special: true, maxPerSeason: 2 },
  { kind: "CONJOINED_MAKEOVER", label: "Conjoined Makeover", min: 25, max: 45, skills: ["design", "runway"], special: true, noSeparateRunway: true, maxPerSeason: 1 },
  { kind: "DANCE", label: "Dance", min: 15, max: 35, skills: ["dance"], maxPerSeason: 3 },
  { kind: "DESIGN", label: "Design", min: 15, max: 35, skills: ["design"], noSeparateRunway: true, maxPerSeason: 3 },
  { kind: "GIRL_GROUP", label: "Girl Group", min: 25, max: 45, skills: ["dance", "improv"], special: true, maxPerSeason: 2 },
  { kind: "IMPROV", label: "Improv", min: 15, max: 35, skills: ["improv"], maxPerSeason: 3 },
  { kind: "KITTY_GIRL_GROUP", label: "Kitty Girl Group", min: 25, max: 45, skills: ["dance", "improv", "comedy"], special: true, maxPerSeason: 1 },
  { kind: "MAKEOVER", label: "Make Over", min: 25, max: 45, skills: ["design", "runway"], special: true, noSeparateRunway: true, maxPerSeason: 1 },
  { kind: "MUSIC_VIDEO", label: "Music Video", min: 25, max: 45, skills: ["dance", "lipsync"], special: true, maxPerSeason: 2 },
  { kind: "POLITICAL_DEBATE", label: "Political Debate", min: 25, max: 45, skills: ["improv", "comedy"], special: true, maxPerSeason: 1 },
  { kind: "QUEENS_OF_COMEDY", label: "Queens of Comedy", min: 25, max: 45, skills: ["comedy", "acting"], special: true, maxPerSeason: 1 },
  { kind: "REINAS_DE_LA_COMEDIA", label: "Reinas de la Comedia", min: 25, max: 45, skills: ["comedy", "acting"], special: true, maxPerSeason: 1 },
  { kind: "ROAST", label: "Roast", min: 25, max: 45, skills: ["comedy", "acting"], special: true, maxPerSeason: 2 },
  { kind: "RUMIX", label: "Rumix", min: 25, max: 45, skills: ["dance", "improv"], special: true, maxPerSeason: 2 },
  { kind: "RUNWAY", label: "Runway", min: 15, max: 35, skills: ["runway"], noSeparateRunway: true, maxPerSeason: 1 },
  { kind: "RUSICAL", label: "Rusical", min: 25, max: 45, skills: ["dance", "lipsync"], special: true, maxPerSeason: 2 },
  { kind: "SNATCH_GAME", label: "Snatch Game", min: 25, max: 45, skills: ["improv", "comedy"], special: true, maxPerSeason: 2 },
  { kind: "SNATCH_GAME_OF_LOVE", label: "Snatch Game of Love", min: 25, max: 45, skills: ["improv", "comedy"], special: true, maxPerSeason: 1 },
  { kind: "STAND_UP", label: "Stand Up", min: 15, max: 35, skills: ["comedy"], maxPerSeason: 2 },
  { kind: "LIPSYNC_SMACKDOWN", label: "Lip-Sync Smackdown", min: 0, max: 15, skills: ["lipsync"], special: true, noSeparateRunway: true, maxPerSeason: 1 },
  { kind: "TALENT_SHOW", label: "Talent Show", min: 40, max: 70, skills: ["acting", "comedy", "dance", "design", "improv", "lipsync"], special: true, noSeparateRunway: true, maxPerSeason: 1 },
  { kind: "THE_BITCHELOR", label: "The Bitchelor", min: 25, max: 45, skills: ["improv", "acting"], special: true, maxPerSeason: 1 },
  { kind: "THE_BOSSY_ROSSY_SHOW", label: "The Bossy Rossy Show", min: 25, max: 45, skills: ["improv", "acting"], special: true, maxPerSeason: 1 },
];

export const MINI_CHALLENGES = [
  "Reading challenge", "Puppet mini-challenge", "Photoshoot", "Mini ball", "Dance challenge", "Quick improv", "Backstage quiz",
] as const;

export const RETURNING_FORMATS: ReturningFormat[] = [
  "CHOOSE", "RANDOM", "READING_IF", "VOTE", "CONJOINED_QUEENS", "QUEENS_OF_COMEDY", "REINAS_DE_LA_COMEDIA",
  "KITTY_GIRL_GROUP", "ATTENTION_GIRL_GROUP", "LIP_SYNC_SMACKDOWN", "LALAPARUZA",
];

const DOUBLE_PREMIERES: PremiereFormat[] = ["DOUBLE", "DOUBLE_NO_ELIMINATION", "DOUBLE_TALENT_SHOW", "DOUBLE_GIRL_GROUPS", "PORKCHOP", "RATE_A_QUEEN"];
const HALF_CAST_RETURN_FORMATS: ReturningFormat[] = ["CONJOINED_QUEENS", "QUEENS_OF_COMEDY", "REINAS_DE_LA_COMEDIA", "KITTY_GIRL_GROUP", "ATTENTION_GIRL_GROUP"];

export function randomInt(min: number, max: number, rng: () => number = Math.random): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function chooseChallenge(
  history: Partial<Record<ChallengeKind, number>> = {},
  rng: () => number = Math.random,
  recentChallenges: ChallengeKind[] = [],
): ChallengeDefinition {
  const available = CHALLENGE_DEFINITIONS.filter((challenge) => (history[challenge.kind] ?? 0) < (challenge.maxPerSeason ?? 3));
  const pool = available.length ? available : CHALLENGE_DEFINITIONS;
  const recent = new Set(recentChallenges.filter(Boolean));
  // Prefer a fresh challenge when the season still has eligible alternatives.
  // Recency is a soft constraint: it never empties the scheduler's candidate pool.
  const fresh = pool.filter((challenge) => !recent.has(challenge.kind));
  const scheduled = fresh.length ? fresh : pool;
  const regular = scheduled.filter((challenge) => !challenge.special);
  const weighted = [...regular, ...regular, ...scheduled.filter((challenge) => challenge.special)];
  return weighted[randomInt(0, weighted.length - 1, rng)] ?? CHALLENGE_DEFINITIONS[0];
}

export function scoreChallengePerformance(
  challenge: ChallengeDefinition,
  skills: QueenSkills,
  rng: () => number = Math.random,
): number {
  const skillTotal = challenge.skills.reduce((sum, skill) => sum + skills[skill], 0);
  return randomInt(challenge.min, challenge.max, rng) - skillTotal;
}

export function scoreRunwayPerformance(skills: QueenSkills, rng: () => number = Math.random): number {
  return randomInt(12, 35, rng) - skills.runway;
}

export type QueenMomentum = { favoritism: number; unfavoritism: number };

export function updateQueenMomentum(
  current: QueenMomentum = { favoritism: 0, unfavoritism: 0 },
  placement: string | null | undefined,
): QueenMomentum {
  switch (placement) {
    case "WIN":
      return { favoritism: current.favoritism + 5, unfavoritism: current.unfavoritism };
    case "HIGH":
      return { favoritism: current.favoritism + 1, unfavoritism: current.unfavoritism };
    case "LOW":
      return { favoritism: current.favoritism, unfavoritism: current.unfavoritism + 1 };
    default:
      return current;
  }
}

export function scoreLipsyncPerformance(
  skills: QueenSkills,
  options: { favoritism?: number; unfavoritism?: number; riggory?: boolean } = {},
  rng: () => number = Math.random,
): number {
  const score = randomInt(0, skills.lipsync, rng);
  return options.riggory ? score : score - (options.unfavoritism ?? 0) + (options.favoritism ?? 0);
}

export function combineChallengeAndRunway(
  challengeScore: number,
  runwayScore: number,
  favoritism = 0,
  challengeRiggory = false,
): number {
  // The live simulator sorts low challenge scores first. Challenge Riggory removes the favoritism adjustment.
  return challengeRiggory ? challengeScore - runwayScore : challengeScore - (runwayScore - favoritism);
}

export function rankEpisodePerformances(
  queens: SimulatorQueen[],
  challenge: ChallengeDefinition,
  options: { challengeRiggory?: boolean; rng?: () => number } = {},
): RankedEpisode {
  const rng = options.rng ?? Math.random;
  const scores = queens.map((queen) => {
    const skills = resolveQueenSkills(queen.name, queen.skills, queen.aliases).skills;
    const challengeScore = scoreChallengePerformance(challenge, skills, rng);
    const runwayScore = challenge.noSeparateRunway ? 0 : scoreRunwayPerformance(skills, rng);
    return {
      queenId: queen.id,
      challengeScore,
      runwayScore,
      combinedScore: combineChallengeAndRunway(challengeScore, runwayScore, queen.favoritism ?? 0, Boolean(options.challengeRiggory)),
    };
  }).sort((a, b) => a.combinedScore - b.combinedScore);

  const count = scores.length;
  // Keep the TOP and BOTTOM groups disjoint as the cast shrinks.
  // Reserve at least one Queen for the winner and up to two HIGH,
  // then allocate the remaining available slots to the bottom group.
  const topCount = Math.min(3, Math.max(1, count - 2));
  const bottomCount = Math.min(3, Math.max(0, count - topCount));
  const top = scores.slice(0, topCount);
  const bottom = bottomCount ? scores.slice(-bottomCount).reverse() : [];
  const winnerIds = top.slice(0, 1).map((score) => score.queenId);
  const highIds = top.slice(1).map((score) => score.queenId);
  const bottomIds = bottom.slice(0, Math.min(2, bottom.length)).map((score) => score.queenId);
  const lowId = bottom[2]?.queenId ?? null;
  const occupied = new Set([...winnerIds, ...highIds, ...bottom.map((score) => score.queenId)]);
  const safeIds = scores.filter((score) => !occupied.has(score.queenId)).map((score) => score.queenId);
  return { challenge, scores, winnerIds, highIds, lowId, bottomIds, safeIds };
}

export type JudgingFormat = "STANDARD" | "NO_WINNER" | "NO_BOTTOM" | "BTM3" | "BTM6" | "DOUBLE_WIN";

export function resolveJudgingFormat(rng: () => number = Math.random): JudgingFormat {
  const roll = randomInt(0, 99, rng);
  if (roll < 8) return "NO_WINNER";
  if (roll < 18) return "NO_BOTTOM";
  if (roll < 32) return "BTM3";
  if (roll < 38) return "BTM6";
  if (roll < 48) return "DOUBLE_WIN";
  return "STANDARD";
}

export function shouldUseTeamChallenge(episodeNumber: number, activeCount: number, rng: () => number = Math.random): boolean {
  return episodeNumber > 1 && activeCount >= 6 && randomInt(0, 99, rng) < 18;
}

export function applyRelationshipInfluence<T extends PerformanceScore>(
  scores: T[],
  relationships: Array<{ a: string; b: string; type: string; strength: number }>,
): T[] {
  const influence = new Map<string, number>();
  for (const relation of relationships) {
    const strength = Math.max(0, Math.min(100, relation.strength));
    const affinity = relation.type === "Amiche" || relation.type === "Alleate" || relation.type === "Mentor e protetta" || relation.type === "Familiari" || relation.type === "Crush" ? 1 : -1;
    const magnitude = Math.round((strength / 100) * 3);
    influence.set(relation.a, (influence.get(relation.a) ?? 0) + affinity * magnitude);
    influence.set(relation.b, (influence.get(relation.b) ?? 0) + affinity * magnitude);
  }
  return scores.map(score => ({
    ...score,
    // Lower combined scores rank higher. Positive relationship affinity therefore reduces the score.
    combinedScore: score.combinedScore - (influence.get(score.queenId) ?? 0),
  })).sort((a, b) => a.combinedScore - b.combinedScore);
}

export function chooseReturningQueen(
  eliminatedIds: string[],
  episodes: Array<{ placements?: Record<string, string>; challengeWinnerId?: string; lipsyncWinnerId?: string | null }>,
  relationships: Array<{ a: string; b: string; type: string; strength: number }>,
  rng: () => number = Math.random,
): string | null {
  if (!eliminatedIds.length) return null;
  const wins = new Map<string, number>();
  const bottoms = new Map<string, number>();
  for (const episode of episodes) {
    for (const id of eliminatedIds) {
      if (episode.challengeWinnerId === id || episode.lipsyncWinnerId === id) wins.set(id, (wins.get(id) ?? 0) + 1);
      if (episode.placements?.[id] === "BTM2" || episode.placements?.[id] === "LOW") bottoms.set(id, (bottoms.get(id) ?? 0) + 1);
    }
  }
  const scoreById = new Map(eliminatedIds.map(id => {
    const allies = relationships.reduce((sum, rel) => {
      if (rel.a !== id && rel.b !== id) return sum;
      const positive = ["Amiche", "Alleate", "Mentor e protetta", "Familiari", "Crush"].includes(rel.type);
      return sum + (positive ? rel.strength : -rel.strength) / 100;
    }, 0);
    return [id, (wins.get(id) ?? 0) * 4 - (bottoms.get(id) ?? 0) * 1.5 + allies + rng() * 0.75] as const;
  }));
  return [...eliminatedIds].sort((a, b) => (scoreById.get(b) ?? 0) - (scoreById.get(a) ?? 0))[0] ?? null;
}

export function rankFinalists(
  ids: string[],
  episodes: Array<{ placements?: Record<string, string>; challengeWinnerId?: string; challengeWinnerIds?: string[] }>,
  placementScores: Record<string, number>,
  stars: Record<string, number> = {},
  format = "STANDARD",
): string[] {
  const metrics = ids.map(id => {
    const placements = episodes.map(ep => ep.placements?.[id]).filter((p): p is string => typeof p === "string" && Object.prototype.hasOwnProperty.call(placementScores, p));
    const total = placements.reduce((sum, p) => sum + placementScores[p], 0);
    const wins = episodes.filter(ep => ep.challengeWinnerId === id || ep.placements?.[id] === "WIN").length;
    const high = episodes.filter(ep => ep.placements?.[id] === "HIGH").length;
    const bottom = episodes.filter(ep => ep.placements?.[id] === "BTM2" || ep.placements?.[id] === "LOW").length;
    return { id, average: placements.length ? total / placements.length : 0, wins, high, bottom, stars: stars[id] ?? 0 };
  });
  return metrics.sort((a,b) => format === "JURY" ? b.average-a.average || b.wins-a.wins || b.high-a.high || a.bottom-b.bottom || ids.indexOf(a.id)-ids.indexOf(b.id) : b.stars-a.stars || b.wins-a.wins || b.average-a.average || b.high-a.high || a.bottom-b.bottom || ids.indexOf(a.id)-ids.indexOf(b.id)).map(row=>row.id);
}

export function getChallengeWinnerCandidateIds(
  ranked: Pick<RankedEpisode, "scores" | "winnerIds" | "highIds">,
  limit = 3,
): string[] {
  const eligible = new Set([...ranked.winnerIds, ...ranked.highIds]);
  return ranked.scores
    .filter((score) => eligible.has(score.queenId))
    .slice(0, Math.max(0, Math.floor(limit)))
    .map((score) => score.queenId);
}

export function rankTeamGroups(teamGroups: string[][], scores: PerformanceScore[]) {
  const scoreByQueen = new Map(scores.map((score) => [score.queenId, score.combinedScore]));
  const rankedTeams = teamGroups
    .map((ids) => ({
      ids,
      score: ids.reduce((sum, id) => sum + (scoreByQueen.get(id) ?? 0), 0) / Math.max(1, ids.length),
    }))
    .sort((a, b) => a.score - b.score);

  return {
    rankedTeams,
    winnerIds: rankedTeams[0]?.ids ?? [],
    // With only two teams there is no separate HIGH team: the runner-up is the losing team.
    highIds: rankedTeams.length >= 3 ? rankedTeams[1]?.ids ?? [] : [],
    bottomIds: rankedTeams.length >= 2 ? rankedTeams[rankedTeams.length - 1]?.ids ?? [] : [],
    safeIds: rankedTeams.length >= 4 ? rankedTeams.slice(2, -1).flatMap((team) => team.ids) : [],
  };
}

export function scoreAssassinBattle(
  challengeQueen: { skills: QueenSkills; favoritism?: number; unfavoritism?: number },
  assassin: { skills: QueenSkills; favoritism?: number; unfavoritism?: number },
  riggory = false,
  rng: () => number = Math.random,
) {
  const challengeScore = scoreLipsyncPerformance(challengeQueen.skills, { favoritism: challengeQueen.favoritism ?? 0, unfavoritism: challengeQueen.unfavoritism ?? 0, riggory }, rng);
  const assassinScore = scoreLipsyncPerformance(assassin.skills, { favoritism: assassin.favoritism ?? 0, unfavoritism: assassin.unfavoritism ?? 0, riggory }, rng);
  return { challengeScore, assassinScore, assassinWon: assassinScore > challengeScore };
}

export function rankLipsyncShowdown(queens: SimulatorQueen[], rng: () => number = Math.random): RankedEpisode {
  const challenge = CHALLENGE_DEFINITIONS.find((item) => item.kind === "LIPSYNC_SMACKDOWN") ?? CHALLENGE_DEFINITIONS[0];
  const scores = queens.map((queen) => {
    const skills = resolveQueenSkills(queen.name, queen.skills, queen.aliases).skills;
    const lipsyncScore = scoreLipsyncPerformance(skills, { riggory: true }, rng);
    return { queenId: queen.id, challengeScore: -lipsyncScore, runwayScore: 0, combinedScore: -lipsyncScore };
  }).sort((a, b) => a.combinedScore - b.combinedScore);
  const topCount = Math.min(3, Math.max(1, scores.length - 2));
  const bottomCount = Math.min(3, Math.max(0, scores.length - topCount));
  const top = scores.slice(0, topCount);
  const bottom = bottomCount ? scores.slice(-bottomCount).reverse() : [];
  const topIds = new Set(top.map((score) => score.queenId));
  const bottomIds = new Set(bottom.map((score) => score.queenId));
  return {
    challenge, scores,
    winnerIds: top.slice(0, 1).map((score) => score.queenId),
    highIds: top.slice(1).map((score) => score.queenId),
    lowId: bottom[2]?.queenId ?? null,
    bottomIds: bottom.slice(0, 2).map((score) => score.queenId),
    safeIds: scores.filter((score) => !topIds.has(score.queenId) && !bottomIds.has(score.queenId)).map((score) => score.queenId),
  };
}

export function scoreFameGamesRunway(queen: SimulatorQueen, rng: () => number = Math.random): number {
  const skills = resolveQueenSkills(queen.name, queen.skills, queen.aliases).skills;
  return scoreRunwayPerformance(skills, rng);
}

export function usesNoEliminationEpisode(format: SeasonFormat): boolean {
  return format === "THAILAND" || format === "ALL_WINNERS";
}

export function getFinaleTarget(format: FinaleFormat): number {
  switch (format) {
    case "TOP5": return 5;
    case "TOP4": case "TEAMS": case "LFTC": case "LFTF": case "JURY": case "RANDOM": return 4;
    case "TOP2": return 2;
    case "TOP3": return 3;
  }
}

export function resolveRandomFinale(rng: () => number = Math.random): Exclude<FinaleFormat, "RANDOM"> {
  // Mirrors the eight finale branches in the live simulator's Random Finale option.
  const formats: Exclude<FinaleFormat, "RANDOM">[] = ["TOP5", "TOP4", "TOP3", "TEAMS", "LFTC", "LFTF", "JURY", "TOP2"];
  return formats[randomInt(0, formats.length - 1, rng)] ?? "TOP3";
}

export function resolveRandomReturningFormat(rng: () => number = Math.random): Exclude<ReturningFormat, "NONE" | "RANDOM_RETURN"> {
  const formats: Exclude<ReturningFormat, "NONE" | "RANDOM_RETURN">[] = [
    "RANDOM", "CHOOSE", "VOTE", "CONJOINED_QUEENS", "QUEENS_OF_COMEDY", "KITTY_GIRL_GROUP", "LALAPARUZA", "LIP_SYNC_SMACKDOWN", "READING_IF", "REINAS_DE_LA_COMEDIA", "ATTENTION_GIRL_GROUP",
  ];
  return formats[randomInt(0, formats.length - 1, rng)] ?? "RANDOM";
}

export function validateSeasonConfig(config: SeasonSimulatorConfig, castCount: number): ConfigIssue[] {
  const issues: ConfigIssue[] = [];
  const issue = (code: string, message: string) => issues.push({ code, message });
  const doublePremiere = DOUBLE_PREMIERES.includes(config.premiereFormat);
  const halfCastReturn = HALF_CAST_RETURN_FORMATS.includes(config.returningFormat);
  if (castCount < 1) issue("EMPTY_CAST", "Il cast è vuoto.");
  if ((config.seasonFormat === "LIPSYNC_FOR_YOUR_LEGACY" || config.seasonFormat === "ALL_WINNERS" || config.finaleFormat === "LFTC") && castCount < 4) {
    issue("MIN_CAST_FOUR", "Lipsync For Your Legacy, All Winners e Lip-Sync For The Crown richiedono almeno 4 Queen.");
  }
  if (config.seasonFormat === "TEAMS" && castCount % 2 !== 0) issue("TEAMS_EVEN_CAST", "Il formato Teams richiede un cast con un numero pari di Queen.");
  if (doublePremiere && castCount < 10) issue("DOUBLE_PREMIERE_MIN_CAST", "I formati Double Premiere richiedono almeno 10 Queen.");
  if (doublePremiere && config.finaleFormat === "TOP5" && castCount < 12) issue("TOP5_DOUBLE_PREMIERE_MIN_CAST", "La finale Top 5 con una Double Premiere richiede almeno 12 Queen.");
  if (config.premiereFormat === "UK3" && castCount < 6) issue("UK3_MIN_CAST", "UK3 Premiere richiede almeno 6 Queen.");
  if (config.premiereFormat === "LATE_ENTRY" && castCount < 6) issue("LATE_ENTRY_MIN_CAST", "Normal Premiere (Late Entry) richiede almeno 6 Queen.");
  if (config.premiereFormat === "SLAYERS" && config.seasonFormat !== "REGULAR") issue("SLAYERS_REGULAR_ONLY", "Normal Premiere (Slayers) è disponibile soltanto con il formato Regular.");
  if (halfCastReturn && castCount < 10) issue("RETURN_FORMAT_MIN_CAST", "Queens of Comedy, Reinas de la Comedia, Kitty Girl Group, Attention Girl Group e Conjoined Queens richiedono almeno 10 Queen.");
  if (config.returningFormat === "READING_IF" && castCount < 9) issue("READING_IF_MIN_CAST", "Reading is Fundamental richiede almeno 9 Queen.");
  if (config.returningFormat === "READING_IF" && config.fameGames) issue("READING_IF_FAME_GAMES", "Reading is Fundamental non è compatibile con Fame Games.");
  if (config.seasonFormat === "TEAMS") {
    if (config.finaleFormat !== "TEAMS") issue("TEAMS_FINALE_REQUIRED", "Il formato Teams richiede Teams Finale.");
    const incompatible = config.premiereFormat !== "NORMAL" || config.returningFormat !== "NONE" || config.immunity || config.goldenBeaver || config.fameGames || config.lalaparuzaSmackdown || config.slayOff || config.reunionSmackdown || config.chocolateBar;
    if (incompatible) issue("TEAMS_SPECIALS_UNSUPPORTED", "Teams non è compatibile con premiere speciali, returning format o twist speciali.");
  }
  if (config.seasonFormat === "ALL_WINNERS") {
    if (castCount < 8) issue("ALL_WINNERS_MIN_CAST", "All Winners richiede almeno 8 Queen.");
    if (config.finaleFormat !== "LFTC") issue("ALL_WINNERS_FINALE", "All Winners richiede la finale Lip-Sync For The Crown.");
    const incompatible = config.premiereFormat !== "NORMAL" || ["VOTE", "CONJOINED_QUEENS", "QUEENS_OF_COMEDY", "REINAS_DE_LA_COMEDIA", "KITTY_GIRL_GROUP", "ATTENTION_GIRL_GROUP", "RANDOM_RETURN", "READING_IF", "CHOOSE", "LALAPARUZA"].includes(config.returningFormat) || config.fameGames || config.chocolateBar || config.slayOff || config.reunionSmackdown || config.finaleFormat !== "LFTC";
    if (incompatible) issue("ALL_WINNERS_SPECIALS_UNSUPPORTED", "All Winners non supporta questa combinazione di premiere, returning format, Fame Games, Chocolate Bar o finale.");
  }
  if (config.immunity && config.goldenBeaver) issue("IMMUNITY_GOLDEN_BEAVER", "Immunity e Golden Beaver non sono compatibili tra loro.");
  if (config.finaleFormat === "RANDOM" && config.seasonFormat === "TEAMS") issue("RANDOM_FINALE_TEAMS", "Random Finale non è compatibile con Teams.");
  if (config.returningFormat === "RANDOM_RETURN" && (config.seasonFormat === "TEAMS" || config.seasonFormat === "ALL_WINNERS")) issue("RANDOM_RETURN_FORMAT", "Random Returning non è compatibile con Teams o All Winners.");
  return issues;
}

export function getImmunityEpisodeLimit(totalCast: number): number {
  return totalCast <= 10 ? 3 : totalCast <= 15 ? 4 : 5;
}

export function getGoldenBeaverEpisodeLimit(totalCast: number): number {
  return totalCast <= 10 ? 5 : totalCast <= 15 ? 6 : 7;
}

export function shouldTriggerReturningFormat(options: {
  format: ReturningFormat;
  activeCount: number;
  eliminatedCount: number;
  totalCast: number;
  episodeNumber: number;
  finaleFormat: FinaleFormat;
  alreadyReturned: boolean;
  rng?: () => number;
}): boolean {
  const { format, activeCount, eliminatedCount, totalCast, episodeNumber, finaleFormat, alreadyReturned } = options;
  const rng = options.rng ?? Math.random;
  if (alreadyReturned || eliminatedCount < 1 || format === "NONE") return false;
  if (["RANDOM", "CHOOSE", "VOTE"].includes(format)) {
    return activeCount < totalCast - 3 && (randomInt(0, 100, rng) < 5 * episodeNumber || activeCount === 5);
  }
  if (format === "LIP_SYNC_SMACKDOWN") {
    const target = getFinaleTarget(finaleFormat);
    return activeCount === target;
  }
  if (format === "LALAPARUZA") return activeCount <= 3 && eliminatedCount > 0;
  if (HALF_CAST_RETURN_FORMATS.includes(format)) return totalCast > 8 && activeCount === Math.round(totalCast / 2);
  if (format === "READING_IF") return episodeNumber > 1 && (totalCast >= 10 ? activeCount === 7 : activeCount === 6);
  return false;
}

export function resolveDoubleOutcome(
  lipsyncScores: number[],
  activeCount: number,
  disableDouble: boolean,
  rng: () => number = Math.random,
): "ELIMINATION" | "DOUBLE_SHANTAY" | "DOUBLE_SASHAY" {
  if (disableDouble || lipsyncScores.length < 2) return "ELIMINATION";
  const [first, second] = lipsyncScores;
  if (first < 2 && second < 2 && activeCount > 6 && randomInt(0, 100, rng) <= 8) return "DOUBLE_SASHAY";
  if (first > 7 && second > 7 && activeCount > 5 && randomInt(0, 100, rng) <= 50) return "DOUBLE_SHANTAY";
  return "ELIMINATION";
}

export function assignRandomChocolateQueen(queens: SimulatorQueen[], rng: () => number = Math.random): string | null {
  if (!queens.length) return null;
  for (const queen of queens) if (randomInt(0, 100, rng) >= 90) return queen.id;
  return queens[randomInt(0, queens.length - 1, rng)]?.id ?? null;
}

export function selectGoldenBeaverSave(
  bottomThreeIds: string[],
  winnerId: string,
  relationships: Array<{ a: string; b: string; strength: number; type?: string }>,
): string | null {
  if (!bottomThreeIds.length) return null;
  const score = (id: string) => relationships.reduce((sum, relation) => {
    if (relation.a === winnerId && relation.b === id || relation.a === id && relation.b === winnerId) return sum + relation.strength;
    return sum;
  }, 0);
  return [...bottomThreeIds].sort((a, b) => score(b) - score(a))[0] ?? null;
}
