"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { getPokemonDailyProgressAction, savePokemonDailyProgressAction, recordPokemonDailyResultAction } from "@/app/(platform)/pokemon/daily-actions";
import { startDailyRedBattleAction, playDailyRedTurnAction } from "@/app/(platform)/pokemon/daily-red-actions";
import { createDokuState, generateDokuPuzzle, submitDokuAnswer, scoreDokuCompletion, type DokuState } from "@/lib/pokemon/native-games";
import { createConnectionsState, generateConnectionsPuzzle, submitConnectionsGuess, getConnectionsHint, scoreConnectionsCompletion, getConnectionsArchiveDates, type ConnectionsState } from "@/lib/pokemon/native-connections";
import { searchPokemonSpecies, normalizePokemonName, type PokemonCatalog, type PokemonSpecies } from "@/lib/pokemon/catalog";

type Mode = "DOKU" | "CONNECTIONS" | "DAILY_RED";
export function NativePokemonDailyGame({ mode, challengeDate }: { mode: Mode; challengeDate: string }) {
  const [catalog, setCatalog] = useState<PokemonCatalog | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    fetch("/data/pokemon/catalog.json").then(r => { if (!r.ok) throw new Error("Pokédex non disponibile"); return r.json(); })
      .then((data: PokemonCatalog) => { if (alive) setCatalog(data); }).catch((e: Error) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, []);
  if (mode === "DAILY_RED") return <DailyRed date={challengeDate} />;
  if (!catalog) return <main className="pokemon-page native-game-page"><p>{error || "Caricamento Pokédex…"}</p></main>;
  return mode === "DOKU" ? <Doku catalog={catalog} date={challengeDate} /> : <Connections catalog={catalog} date={challengeDate} />;
}

function Doku({ catalog, date }: { catalog: PokemonCatalog; date: string }) {
  const puzzle = useMemo(() => generateDokuPuzzle(catalog, date), [catalog, date]);
  const [state, setState] = useState<DokuState>(() => createDokuState...[truncated]