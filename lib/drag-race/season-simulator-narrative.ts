export type NarrativePlacement = "WIN" | "HIGH" | "SAFE" | "LOW" | "BTM2" | "ELIM" | string;
export interface NarrativeQueen { id: string; name: string; }
export interface NarrativeEpisode {
  number: number; challenge: string; judgeFormat?: string; placements: Record<string, NarrativePlacement>;
  challengeWinnerId?: string | null; challengeWinnerIds?: string[];
  miniChallengeWinnerId?: string | null; miniReward?: string | null;
  bottomIds?: string[]; savedQueenId?: string | null; lipsyncWinnerId?: string | null;
  eliminatedIds?: string[]; outcome?: string; returningQueenId?: string | null;
}
export interface NarrativeRelationship { id: string; a: string; b: string; type: string; strength: number; history: string[]; }
export interface NarrativeDynamic { id: string; title: string; text: string; kind: "queen" | "relationship"; }
export interface NarrativeConfessional { queenId: string; queenName: string; quote: string; }
export interface EpisodeNarrativeSections {
  opening: string; recap: string | null; dynamics: NarrativeDynamic[];
  confessionals: NarrativeConfessional[]; challengeIntro: string;
  miniChallengeIntro: string | null; fullText: string;
}
export interface BuildEpisodeNarrativeInput {
  episodeNumber: number; challenge: string; activeQueenIds: string[];
  queens: NarrativeQueen[]; previousEpisodes: NarrativeEpisode[];
  relationships: NarrativeRelationship[]; miniChallenge?: string | null;
  miniChallengeWinnerId?: string | null; miniReward?: string | null; r¶»§q«^