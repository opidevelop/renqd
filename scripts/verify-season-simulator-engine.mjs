import assert from 'node:assert/strict';
import { SOURCE_QUEEN_STATS } from '../lib/drag-race/source-queen-stats.ts';
import {
  CHALLENGE_DEFINITIONS, DEFAULT_QUEEN_SKILLS, chooseChallenge, resolveJudgingFormat, shouldUseTeamChallenge, applyRelationshipInfluence, chooseReturningQueen, rankFinalists, assignRandomChocolateQueen,
  combineChallengeAndRunway, createSeededRandom, getFinaleTarget,
  rankEpisodePerformances, rankLipsyncShowdown, getChallengeWinnerCandidateIds, rankTeamGroups, resolveDoubleOutcome, resolveQueenSkills,
  resolveRandomFinale, scoreChallengePerformance, scoreLipsyncPerformance,
  scoreRunwayPerformance, scoreAssassinBattle, scoreFameGamesRunway, shouldTriggerReturningFormat, updateQueenMomentum, usesNoEliminationEpisode, validateSeasonConfig,
} from '../lib/drag-race/season-simulator-engine.ts';

const rng = () => 0.5;
const queen = (id, name, skills) => ({ id, name, skills });

assert.ok(SOURCE_QUEEN_STATS.length > 500);
assert.equal(new Set(SOURCE_QUEEN_STATS.map((queen) => queen.name)).size, SOURCE_QUEEN_STATS.length);
for (const queen of SOURCE_QUEEN_STATS) {
  const resolved = resolveQueenSkills(queen.name);
  assert.equal(resolved.source, 'myrainboww', `missing source profile: ${queen.name}`);
  for (const value of Object.values(resolved.skills)) assert.ok(value >= 0 && value <= 15, `invalid stat: ${queen.name}`);
}

const known = resolveQueenSkills('Jujubee');
assert.equal(known.source, 'myrainboww');
assert.equal(Object.keys(known.skills).length, 7);
for (const value of Object.values(known.skills)) assert.ok(value >= 0 && value <= 15);
assert.equal(resolveQueenSkills('Queen Not In Source').source, 'balanced-fallback');
assert.deepEqual(resolveQueenSkills('Queen Not In Source').skills, DEFAULT_QUEEN_SKILLS);

const acting = CHALLENGE_DEFINITIONS.find((item) => item.kind === 'ACTING');
assert.ok(acting);
const weak = { ...DEFAULT_QUEEN_SKILLS, acting: 2 };
const strong = { ...DEFAULT_QUEEN_SKILLS, acting: 14 };
assert.ok(scoreChallengePerformance(acting, strong, rng) < scoreChallengePerformance(acting, weak, rng));
assert.ok(scoreRunwayPerformance({ ...DEFAULT_QUEEN_SKILLS, runway: 15 }, rng) < scoreRunwayPerformance({ ...DEFAULT_QUEEN_SKILLS, runway: 1 }, rng));
assert.equal(scoreLipsyncPerformance(DEFAULT_QUEEN_SKILLS, { favoritism: 20, unfavoritism: 20, riggory: true }, rng), 4);
assert.equal(scoreLipsyncPerformance(DEFAULT_QUEEN_SKILLS, { favoritism: 5, unfavoritism: 2, riggory: false }, rng), 7);
assert.equal(combineChallengeAndRunway(20, 10, 5, true), 10);
assert.equal(combineChallengeAndRunway(20, 10, 5, false), 15);

const cast = Array.from({ length: 12 }, (_, i) => queen(`q${i}`, `Jujubee ${i}`, { ...DEFAULT_QUEEN_SKILLS, acting: i }));

const challengeHistory = { ACTING: 1, DESIGN: 1 };
const recentAware = chooseChallenge(challengeHistory, () => 0, ['ACTING', 'DESIGN']);
assert.notEqual(recentAware.kind, 'ACTING');
assert.notEqual(recentAware.kind, 'DESIGN');
const fallbackRecent = chooseChallenge({}, () => 0, CHALLENGE_DEFINITIONS.map((item) => item.kind));
assert.ok(CHALLENGE_DEFINITIONS.some((item) => item.kind === fallbackRecent.kind), 'scheduler must retain a fallback when all challenges are recent');

assert.equal(resolveJudgingFormat(() => 0), 'NO_WINNER');
assert.equal(resolveJudgingFormat(() => 0.1), 'NO_BOTTOM');
assert.equal(resolveJudgingFormat(() => 0.25), 'BTM3');
assert.equal(resolveJudgingFormat(() => 0.35), 'BTM6');
assert.equal(resolveJudgingFormat(() => 0.45), 'DOUBLE_WIN');
assert.equal(shouldUseTeamChallenge(1, 12, () => 0), false);
assert.equal(shouldUseTeamChallenge(2, 12, () => 0), true);
assert.equal(shouldUseTeamChallenge(2, 5, () => 0), false);
const relationAdjusted = applyRelationshipInfluence([
  { queenId: 'ally', challengeScore: 10, runwayScore: 0, combinedScore: 10 },
  { queenId: 'rival', challengeScore: 10, runwayScore: 0, combinedScore: 10 },
], [{ a: 'ally', b: 'other', type: 'Amiche', strength: 100 }, { a: 'rival', b: 'other', type: 'Nemiche', strength: 100 }]);
assert.equal(relationAdjusted[0].queenId, 'ally');
assert.equal(chooseReturningQueen(['a', 'b'], [{ challengeWinnerId: 'a', placements: { b: 'BTM2' } }], [], () => 0), 'a');
const finalistOrder = rankFinalists(['a', 'b'], [
  { challengeWinnerId: 'a', placements: { a: 'WIN', b: 'BTM2' } },
  { challengeWinnerId: 'b', placements: { a: 'SAFE', b: 'WIN' } },
], { WIN: 5, SAFE: 2, BTM2: 0 });
assert.deepEqual(finalistOrder, ['a', 'b']);

const talentShow = CHALLENGE_DEFINITIONS.find((item) => item.kind === 'TALENT_SHOW');
assert.ok(talentShow);
assert.deepEqual(talentShow.skills, ['acting', 'comedy', 'dance', 'design', 'improv', 'lipsync']);
const talentStrong = { ...DEFAULT_QUEEN_SKILLS, acting: 15, comedy: 15, dance: 15, design: 15, improv: 15, lipsync: 15 };
const talentWeak = { ...DEFAULT_QUEEN_SKILLS, acting: 1, comedy: 1, dance: 1, design: 1, improv: 1, lipsync: 1 };
assert.ok(scoreChallengePerformance(talentShow, talentStrong, rng) < scoreChallengePerformance(talentShow, talentWeak, rng), 'Talent Show must reward all six source skills');

const lipsyncSmackdown = CHALLENGE_DEFINITIONS.find((item) => item.kind === 'LIPSYNC_SMACKDOWN');
assert.ok(lipsyncSmackdown, 'Slay Off must have a dedicated challenge definition');
assert.equal(lipsyncSmackdown.label, 'Lip-Sync Smackdown');
assert.equal(rankLipsyncShowdown(cast.slice(0, 4), rng).challenge.kind, 'LIPSYNC_SMACKDOWN');
assert.equal(usesNoEliminationEpisode('THAILAND'), true);
assert.equal(usesNoEliminationEpisode('ALL_WINNERS'), true);
assert.equal(usesNoEliminationEpisode('REGULAR'), false);

assert.deepEqual(updateQueenMomentum({ favoritism: 0, unfavoritism: 0 }, 'WIN'), { favoritism: 5, unfavoritism: 0 });
assert.deepEqual(updateQueenMomentum({ favoritism: 5, unfavoritism: 0 }, 'HIGH'), { favoritism: 6, unfavoritism: 0 });
assert.deepEqual(updateQueenMomentum({ favoritism: 6, unfavoritism: 0 }, 'LOW'), { favoritism: 6, unfavoritism: 1 });
assert.deepEqual(updateQueenMomentum({ favoritism: 6, unfavoritism: 1 }, 'SAFE'), { favoritism: 6, unfavoritism: 1 });
const ranked = rankEpisodePerformances(cast, acting, { rng, challengeRiggory: true });
assert.equal(ranked.scores.length, 12);
assert.equal(ranked.winnerIds.length, 1);
assert.equal(ranked.bottomIds.length, 2);
assert.equal(new Set([...ranked.winnerIds, ...ranked.highIds, ...ranked.bottomIds, ...ranked.safeIds, ranked.lowId]).size, 12);

for (const count of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
  const shrinkingCast = cast.slice(0, count);
  const result = rankEpisodePerformances(shrinkingCast, acting, { rng, challengeRiggory: true });
  const topIds = new Set([...result.winnerIds, ...result.highIds]);
  const bottomIds = new Set([...result.bottomIds, ...(result.lowId ? [result.lowId] : [])]);
  assert.equal([...topIds].some((id) => bottomIds.has(id)), false, `TOP/BOTTOM overlap with cast size ${count}`);
  assert.equal(new Set([...topIds, ...bottomIds, ...result.safeIds]).size, count, `placements do not cover cast size ${count}`);
  assert.ok(result.highIds.length <= 2, `too many HIGH placements with cast size ${count}`);
  const showdownResult = rankLipsyncShowdown(shrinkingCast, rng);
  const showdownTop = new Set([...showdownResult.winnerIds, ...showdownResult.highIds]);
  const showdownBottom = new Set([...showdownResult.bottomIds, ...(showdownResult.lowId ? [showdownResult.lowId] : [])]);
  assert.equal([...showdownTop].some((id) => showdownBottom.has(id)), false, `Slay Off TOP/BOTTOM overlap with cast size ${count}`);
}

// Manual winner candidates must come only from the actual WIN/HIGH placement IDs.
const fourQueens = cast.slice(0, 4);
const fourQueenRanking = rankEpisodePerformances(fourQueens, acting, { rng, challengeRiggory: true });
const fourQueenCandidates = getChallengeWinnerCandidateIds(fourQueenRanking, 3);
assert.equal(fourQueenCandidates.length, 2);
assert.deepEqual(new Set(fourQueenCandidates), new Set([...fourQueenRanking.winnerIds, ...fourQueenRanking.highIds]));
assert.equal(fourQueenCandidates.some((id) => fourQueenRanking.bottomIds.includes(id) || id === fourQueenRanking.lowId), false);

// A two-team episode has a winner and a losing team, not the same team marked HIGH and BOTTOM.
const teamScores = ["a", "b", "c", "d", "e", "f"].map((queenId, index) => ({
  queenId, challengeScore: index, runwayScore: 0, combinedScore: index,
}));
const twoTeamRanking = rankTeamGroups([["a", "b", "c"], ["d", "e", "f"]], teamScores);
assert.deepEqual(twoTeamRanking.highIds, []);
assert.deepEqual(twoTeamRanking.winnerIds, ["a", "b", "c"]);
assert.deepEqual(twoTeamRanking.bottomIds, ["d", "e", "f"]);
assert.equal(twoTeamRanking.winnerIds.some((id) => twoTeamRanking.bottomIds.includes(id)), false);
const threeTeamRanking = rankTeamGroups([["a", "b"], ["c", "d"], ["e", "f"]], teamScores);
assert.deepEqual(threeTeamRanking.highIds, ["c", "d"]);
assert.deepEqual(threeTeamRanking.bottomIds, ["e", "f"]);

const regular = { premiereFormat: 'NORMAL', returningFormat: 'NONE', seasonFormat: 'REGULAR', finaleFormat: 'TOP3', disableDouble: false, challengeRiggory: false, lipsyncRiggory: false, immunity: false, goldenBeaver: false, fameGames: false, lalaparuzaSmackdown: false, slayOff: false, reunionSmackdown: false, chocolateBar: false, chocolateMode: 'RANDOM', solidBackground: false };
assert.deepEqual(validateSeasonConfig(regular, 12), []);
assert.ok(validateSeasonConfig({ ...regular, seasonFormat: 'TEAMS', finaleFormat: 'TOP3' }, 11).some((item) => item.code === 'TEAMS_EVEN_CAST'));
assert.ok(validateSeasonConfig({ ...regular, premiereFormat: 'DOUBLE', finaleFormat: 'TOP5' }, 10).some((item) => item.code === 'TOP5_DOUBLE_PREMIERE_MIN_CAST'));
assert.ok(validateSeasonConfig({ ...regular, immunity: true, goldenBeaver: true }, 12).some((item) => item.code === 'IMMUNITY_GOLDEN_BEAVER'));
assert.ok(validateSeasonConfig({ ...regular, seasonFormat: 'ALL_WINNERS', finaleFormat: 'TOP3' }, 8).some((item) => item.code === 'ALL_WINNERS_FINALE'));

assert.equal(getFinaleTarget('TOP5'), 5);
assert.equal(getFinaleTarget('TOP3'), 3);
assert.ok(['TOP5','TOP4','TOP3','TOP2','TEAMS','LFTC','LFTF','JURY'].includes(resolveRandomFinale(createSeededRandom(42))));
assert.equal(resolveDoubleOutcome([1, 1], 10, false, () => 0), 'DOUBLE_SASHAY');
assert.equal(resolveDoubleOutcome([9, 9], 10, false, () => 0), 'DOUBLE_SHANTAY');
assert.equal(resolveDoubleOutcome([9, 9], 10, true, () => 0), 'ELIMINATION');
assert.equal(assignRandomChocolateQueen(cast, createSeededRandom(5)) !== null, true);
assert.equal(shouldTriggerReturningFormat({ format: 'LIP_SYNC_SMACKDOWN', activeCount: 3, eliminatedCount: 9, totalCast: 12, episodeNumber: 8, finaleFormat: 'TOP3', alreadyReturned: false }), true);

const showdown = rankLipsyncShowdown(cast, rng);
assert.equal(showdown.scores.length, 12);
assert.equal(showdown.winnerIds.length, 1);
assert.equal(showdown.bottomIds.length, 2);
assert.ok(scoreFameGamesRunway({ id: "fame", name: "Jujubee", skills: known.skills }, rng) >= 12);
const assassinBattle = scoreAssassinBattle({ skills: { ...DEFAULT_QUEEN_SKILLS, lipsync: 2 } }, { skills: { ...DEFAULT_QUEEN_SKILLS, lipsync: 15 } }, true, rng);
assert.equal(assassinBattle.assassinWon, true);
assert.ok(assassinBattle.assassinScore > assassinBattle.challengeScore);

const teamsConfig = { ...regular, seasonFormat: "TEAMS", finaleFormat: "TEAMS" };
assert.deepEqual(validateSeasonConfig(teamsConfig, 12), []);
const assassinConfig = { ...regular, seasonFormat: "LIPSYNC_ASSASSIN" };
assert.deepEqual(validateSeasonConfig(assassinConfig, 12), []);
const thailandConfig = { ...regular, seasonFormat: "THAILAND" };
assert.deepEqual(validateSeasonConfig(thailandConfig, 12), []);
const legacyConfig = { ...regular, seasonFormat: "LIPSYNC_FOR_YOUR_LEGACY" };
assert.deepEqual(validateSeasonConfig(legacyConfig, 12), []);

for (const premiereFormat of ["NORMAL", "NO_ELIMINATION", "SLAYERS", "LATE_ENTRY", "DOUBLE", "DOUBLE_NO_ELIMINATION", "DOUBLE_TALENT_SHOW", "DOUBLE_GIRL_GROUPS", "PORKCHOP", "RATE_A_QUEEN", "UK3"]) {
  const issues = validateSeasonConfig({ ...regular, premiereFormat }, 12);
  assert.ok(Array.isArray(issues), `premiere validation failed: ${premiereFormat}`);
}
assert.equal(shouldTriggerReturningFormat({ format: "CHOOSE", activeCount: 5, eliminatedCount: 7, totalCast: 12, episodeNumber: 8, finaleFormat: "TOP3", alreadyReturned: false }), true);
assert.equal(shouldTriggerReturningFormat({ format: "LIP_SYNC_SMACKDOWN", activeCount: 3, eliminatedCount: 9, totalCast: 12, episodeNumber: 8, finaleFormat: "TOP3", alreadyReturned: false }), true);
assert.equal(shouldTriggerReturningFormat({ format: "LALAPARUZA", activeCount: 3, eliminatedCount: 9, totalCast: 12, episodeNumber: 8, finaleFormat: "TOP3", alreadyReturned: false }), true);

console.log('Season simulator engine and format checks passed.');
