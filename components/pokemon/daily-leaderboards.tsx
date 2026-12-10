"use client";
import { useState } from "react";

type GameMode = "DOKU" | "CONNECTIONS" | "DAILY_RED";
type Period = "daily" | "weekly";
type Row = {
  username: string; wins: number; total_xp: number; games_played: number;
  errors: number; hints: number; average_seconds: number | null; rank_position: number;
};
type Boards = Record<GameMode, Record<Period, Row[]>>;
export type PokemonDailyLeaderboardsProps = { boards: Boards };

export function PokemonDailyLeaderboards({ boards }: PokemonDailyLeaderboardsProps) {
  const [mode,setMode]=useState<GameMode>("DOKU");
  const [period,setPeriod]=useState<Period>("daily");
  const rows=boards[mode]?.[period]??[];
  return <section className="pokemon-daily-leaderboard">
    <div className="pokemon-daily-leaderboard-heading"><div><span className="pokemon-page-eyebrow">LA COMMUNITY RENQD</span><h2>Classifiche Pokémon</h2><p>Prima vittorie e completamenti, poi EXP. In Connections contano anche errori e suggerimenti.</p></div><div className="pokemon-leaderboard-period"><button className={period==="daily"?"is-active":""} onClick={()=>setPeriod("daily")}>Oggi</button><button className={period==="weekly"?"is-active":""} onClick={()=>setPeriod("weekly")}>Settimana</button></div></div>
    <div className="pokemon-leaderboard-modes"><button className={mode==="DOKU"?"is-active":""} onClick={()=>setMode("DOKU")}>Pokédoku</button><button className={mode==="CONNECTIONS"?"is-active":""} onClick={()=>setMode("CONNECTIONS")}>Connections</button><button className={mode==="DAILY_RED"?"is-active":""} onClick={()=>setMode("DAILY_RED")}>Daily Red</button></div>
    <div className="pokemon-leaderboard-table"><div className="pokemon-leaderboard-row is-head"><span>#</span><span>Allenatore</span><span>Vittorie</span>{mode==="CONNECTIONS"&&<><span>Errori</span><span>Aiuti</span></>}<span>EXP</span></div>
      {rows.slice(0,10).map(row=><div className="pokemon-leaderboard-row" key={row.username}><b>{row.rank_position}</b><div className="pokemon-leaderboard-name"><strong>@{row.username}</strong>{mode==="CONNECTIONS"&&row.average_seconds!==null&&<small>Tempo medio {Math.round(row.average_seconds)}s</small>}</div><span>{row.wins}</span>{mode==="CONNECTIONS"&&<><span>{row.errors}</span><span>{row.hints}</span></>}<span>{row.total_xp}</span></div>)}
      {!rows.length&&<p className="pokemon-leaderboard-empty">Nessun risultato in questa classifica per ora.</p>}
    </div>
    {mode==="CONNECTIONS"&&rows.some(row=>row.average_seconds!==null)&&<p className="pokemon-leaderboard-footnote">Il tempo medio è mostrato nelle statistiche personali e non modifica la posizione in classifica.</p>}
  </section>;
}
