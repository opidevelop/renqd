import { Award, Crown, Music2, Trophy } from "lucide-react";

type BadgeItem = { artistId: string; artistName: string; tier: string; score: number; matchesPlayed: number };
type AchievementItem = { code: string; unlockedAt: string };
type ModeItem = { mode: string; matchesPlayed: number; totalScore: number; bestScore: number; correct: number; wrong: number; skipped: number; bestCombo: number };
type GenreItem = { genre: string; matchesSelected: number };
type RecentItem = { id: string; mode: string; gameType: string; score: number; correct: number; wrong: number; skipped: number; bestCombo: number; normalizedScore: number | null; tier: string | null; createdAt: string };
type Stats = { modes?: ModeItem[]; favouriteGenres?: GenreItem[]; recentResults?: RecentItem[] };

const tiers: Record<string,string> = { TOP_0_01:"Top 0,01%", TOP_0_1:"Top 0,1%", TOP_1:"Top 1%", TOP_5:"Top 5%", TOP_10:"Top 10%", TOP_25:"Top 25%", TOP_50:"Top 50%", RISING:"In crescita" };
const achievements: Record<string,{name:string;description:string}> = {
  PERFECT_SCORE:{name:"Perfect Score",description:"Completa una partita senza errori o brani saltati"},
  SPEED_DEMON:{name:"Speed Demon",description:"Rispondi rapidamente ad almeno l’80% di cinque o più brani a tempo"},
  NO_MISTAKES:{name:"No Mistakes",description:"Completa una sfida senza risposte errate"},
  DISCOGRAPHY_MASTER:{name:"Discography Master",description:"Raggiungi almeno il 90% in una sfida Top Fan da 20 o più brani"},
  STREAK_MASTER:{name:"Streak Master",description:"Raggiungi una combo di almeno 10 risposte corrette"},
  ULTIMATE_FAN:{name:"Ultimate Fan",description:"Indovina tutti i brani in una sfida Top Fan da 20+, combo 10+"},
  FIRST_CHALLENGE:{name:"First Challenge",description:"Completa la tua prima partita Soundcheck"},
  ARTIST_COLLECTOR:{name:"Artist Collector",description:"Conquista badge per almeno 10 artisti"},
};

export function SoundcheckProfileSection({ badges, unlockedAchievements, stats, publicView = false }: {
  badges: BadgeItem[]; unlockedAchievements: AchievementItem[]; stats?: Stats; publicView?: boolean;
}) {
  const modes = stats?.modes ?? [];
  const matches = modes.reduce((sum,item)=>sum+Number(item.matchesPlayed),0);
  const correct = modes.reduce((sum,item)=>sum+Number(item.correct),0);
  const combo = Math.max(0,...modes.map(item=>Number(item.bestCombo)));
  const unlocked = new Map(unlockedAchievements.map(item=>[item.code,item]));
  const visibleAchievements = Object.entries(achievements).filter(([code])=>!publicView || unlocked.has(code));
  return <section className="profile-hub-section profile-hub-soundcheck" data-hub="soundcheck">
    <header className="profile-hub-intro">
      <div><span className="profile-hub-eyebrow">HUB 04 · MUSICA</span><h2>Soundcheck</h2><p>La tua collezione musicale, i tuoi artisti e i traguardi conquistati.</p></div>
      <span className="profile-hub-symbol"><Music2 size={25}/></span>
    </header>
    <div className="profile-hub-metrics">
      {stats ? <><article><strong>{matches.toLocaleString("it-IT")}</strong><span>PARTITE</span></article><article><strong>{correct.toLocaleString("it-IT")}</strong><span>RISPOSTE CORRETTE</span></article><article><strong>{combo}</strong><span>MIGLIOR COMBO</span></article></> : <><article><strong>{badges.length}</strong><span>BADGE ARTISTA</span></article><article><strong>{unlockedAchievements.length}</strong><span>ACHIEVEMENT</span></article></>}
    </div>
    <section className="profile-hub-panel">
      <div className="profile-hub-panel-heading"><div><span>TOP FAN</span><h3>Artisti conquistati</h3></div><Crown size={19}/></div>
      {badges.length ? <div className="profile-hub-badge-grid">{badges.map(badge=><article key={badge.artistId}><span><Crown size={16}/></span><div><strong>{badge.artistName}</strong><small>{tiers[badge.tier]??badge.tier.replaceAll("_"," ")} · {Number(badge.score).toLocaleString("it-IT")}% · {badge.matchesPlayed} partite</small></div></article>)}</div> : <p className="profile-hub-empty">Nessun badge Top Fan ancora. Completa una sfida per iniziare la tua collezione.</p>}
    </section>
    <section className="profile-hub-panel">
      <div className="profile-hub-panel-heading"><div><span>TRAGUARDI</span><h3>Achievement</h3></div><Award size={19}/></div>
      <div className="profile-hub-achievement-grid">{visibleAchievements.map(([code,item])=>{const earned=unlocked.get(code);return <article className={earned?"is-unlocked":"is-locked"} key={code}><span><Trophy size={15}/></span><div><strong>{item.name}</strong><small>{item.description}</small>{earned&&<time>{new Date(earned.unlockedAt).toLocaleDateString("it-IT")}</time>}</div></article>;})}</div>{publicView && unlockedAchievements.length===0 ? <p className="profile-hub-empty">Nessun achievement condiviso al momento.</p> : null}
    </section>
    {stats?.favouriteGenres?.length ? <section className="profile-hub-panel"><div className="profile-hub-panel-heading"><div><span>ASCOLTI E PREFERENZE</span><h3>Generi preferiti</h3></div><Music2 size={19}/></div><div className="profile-hub-chip-list">{stats.favouriteGenres.map(item=><span key={item.genre}>{item.genre}<small>{item.matchesSelected}</small></span>)}</div></section> : null}
    {stats?.recentResults?.length ? <section className="profile-hub-panel"><div className="profile-hub-panel-heading"><div><span>ATTIVITÀ</span><h3>Ultime partite</h3></div></div><div className="profile-hub-results">{stats.recentResults.map(item=><article key={item.id}><div><strong>{item.mode==="TOP_FAN"?"Top Fan":"Guess the Song"} · {item.gameType==="SOLO"?"Solo":item.gameType==="BATTLE_ROYALE"?"Battle Royale":"Parallel Play"}</strong><small>{new Date(item.createdAt).toLocaleDateString("it-IT")} · {item.correct} corrette · {item.wrong} errori · combo ×{item.bestCombo}</small></div><b>{Number(item.score).toLocaleString("it-IT")} pt</b></article>)}</div></section> : null}
    {!publicView ? <a className="profile-hub-open-link" href="/soundcheck">Apri Soundcheck <Music2 size={15}/></a> : null}
  </section>;
}
