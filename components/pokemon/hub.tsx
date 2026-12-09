import Link from "next/link";
import { FranchiseBanner } from "@/components/franchise-banner";
import { PokemonProgressSummary } from "@/components/pokemon/progress-summary";
import { PokemonDailyLeaderboards, type PokemonDailyLeaderboardsProps } from "@/components/pokemon/daily-leaderboards";
import { ArrowUpRight, Check, Circle, Crown, Grid3X3, Puzzle, Sparkles, Swords } from "lucide-react";

const modes = [
  { href: "/pokemon/ultimate-favourite", title: "Ultimate Favourite", subtitle: "La tua matrice Pokémon personale", icon: Crown, status: "CREA LA TUA MATRICE", accent: "favourite" },
  { href: "/pokemon/name-em-all", title: "Name ’Em All", subtitle: "Quanti Pokémon riesci a riconoscere?", icon: Grid3X3, status: "GIOCA IN SOLITARIA O INSIEME", accent: "name" },
  { href: "/pokemon/doku", title: "Pokédoku", subtitle: "Completa la griglia quotidiana 3×3", icon: Puzzle, status: "SFIDA GIORNALIERA", accent: "daily" },
  { href: "/pokemon/connections", title: "PokéConnections", subtitle: "Raggruppa 16 Pokémon in quattro categorie", icon: Sparkles, status: "SFIDA GIORNALIERA", accent: "daily" },
  { href: "/pokemon/daily-red", title: "Daily Red", subtitle: "Una battaglia quotidiana contro un Allenatore", icon: Swords, status: "SFIDA GIORNALIERA", accent: "daily" },
];

export function PokemonHub({ dokuCompleted, connectionsCompleted, dailyRedCompleted, totalXp, currentStreak, longestStreak, leaderboards, rewards }: { dokuCompleted: boolean; connectionsCompleted: boolean; dailyRedCompleted: boolean; totalXp: number; currentStreak: number; longestStreak: number; leaderboards: PokemonDailyLeaderboardsProps["boards"]; rewards: Array<{reward_key:string;reward_kind:string}> }) {
  return (
    <main className="pokemon-hub">
      <FranchiseBanner bannerId="pokemon-hub" theme="pokemon" background="/images/banners/pokemon/pokemon_2.webp" title={<>Pokémon, <em>il tuo universo.</em></>} description="Colleziona preferenze, mettiti alla prova e affronta le sfide quotidiane." characters={[{src:"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/471.png"},{src:"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/470.png"},{src:"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/196.png"}]} />
      <PokemonProgressSummary totalXp={totalXp} currentStreak={currentStreak} longestStreak={longestStreak} rewards={rewards} compact />
      <section className="pokemon-hub-modes">
        <div className="pokemon-section-heading"><div><span className="pokemon-page-eyebrow">SCEGLI LA TUA ESPERIENZA</span><h2>Le modalità.</h2></div></div>
        <div className="pokemon-mode-grid">
          {modes.map(({ href, title, subtitle, icon: Icon, status, accent }, index) => {
            const isDoku = href === "/pokemon/doku";
            const isConnections = href === "/pokemon/connections";
            const isDailyRed = href === "/pokemon/daily-red";
            const isDaily = isDoku || isConnections || isDailyRed;
            const isComplete = isDoku ? dokuCompleted : isConnections ? connectionsCompleted : isDailyRed ? dailyRedCompleted : false;
            return (
            <Link className={"pokemon-mode-card pokemon-mode-" + accent} href={href} key={href}>
              <span className="pokemon-mode-index">0{index + 1}</span>
              <span className="pokemon-mode-icon"><Icon size={22} /></span>
              <span className="pokemon-mode-copy"><strong>{title}</strong><small>{subtitle}</small></span>
              {isDaily ? <span className={"pokemon-mode-completion" + (isComplete ? " is-done" : "")}>{isComplete ? <Check size={13}/> : <Circle size={12}/>} {isComplete ? "Fatto" : "Non fatto"}</span> : <span className="pokemon-mode-status">{status}</span>}
              <ArrowUpRight className="pokemon-mode-arrow" size={18} />
            </Link>
          );
          })}
        </div>
      </section>
      <PokemonDailyLeaderboards boards={leaderboards} />
    </main>
  );
}
