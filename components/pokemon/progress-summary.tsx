export function getPokemonLevel(totalXp: number) {
  return Math.min(100, 1 + Math.max(0, Math.floor((-96 + Math.sqrt(9216 + 16 * Math.max(0, totalXp))) / 8)));
}
function xpThreshold(level: number) {
  const step = Math.max(0, level - 1);
  return 4 * step * step + 96 * step;
}
const REWARD_LABELS: Record<string,string> = {
  "title-allenatore-esordiente":"Allenatore esordiente",
  "title-capopalestra":"Capopalestra",
  "title-superquattro":"Superquattro",
  "title-campione":"Campione",
  "title-maestro-pokemon":"Maestro Pokémon",
  "badge-prima-vittoria":"Prima vittoria",
  "badge-streak-7-giorni":"Streak di 7 giorni",
  "badge-streak-30-giorni":"Streak di 30 giorni",
  "badge-tripletta-giornaliera":"Tripletta giornaliera",
  "cosmetic-pikachu-compagno":"Compagno Pikachu",
  "cosmetic-eevee-aura":"Aura Eevee",
  "cosmetic-charizard-aura":"Aura Charizard",
};
export function PokemonProgressSummary({ totalXp, currentStreak, longestStreak, compact = false, rewards = [] }: {
  totalXp: number; currentStreak: number; longestStreak: number; compact?: boolean;
  rewards?: Array<{ reward_key: string; reward_kind: string }>;
}) {
  const level = getPokemonLevel(totalXp);
  const start = xpThreshold(level);
  const end = level >= 100 ? start : xpThreshold(level + 1);
  const progress = level >= 100 ? 100 : Math.max(0, Math.min(100, ((totalXp - start) / Math.max(1, end - start)) * 100));
  return <section className={"pokemon-progress-summary" + (compact ? " is-compact" : "")}>
    <div className="pokemon-progress-top"><div><span className="pokemon-page-eyebrow">POKÉMON TRAINER LEVEL</span><strong>Livello {level}</strong></div><div className="pokemon-progress-xp"><b>{totalXp.toLocaleString("it-IT")}</b><small>EXP totali</small></div></div>
    <div className="pokemon-progress-track"><i style={{ width: progress + "%" }} /></div>
    <div className="pokemon-progress-bottom"><span>{level >= 100 ? "Livello massimo raggiunto" : (end - totalXp).toLocaleString("it-IT") + " EXP al livello " + (level + 1)}</span><div><span>🔥 {currentStreak} streak</span><span>Record {longestStreak}</span></div></div>
    {rewards.length>0&&<div className="pokemon-reward-list">{rewards.map(reward=><span key={reward.reward_key} data-kind={reward.reward_kind}>{REWARD_LABELS[reward.reward_key]??reward.reward_key}</span>)}</div>}
  </section>;
}
