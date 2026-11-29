import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ArrowLeft, Trophy, Star, Music, Mic2 } from "lucide-react";
import { CatalogReportButton } from "@/components/drag-race/catalog-report-button";
import { SeasonCatalogPoster } from "@/components/drag-race/season-catalog-poster";

export const dynamic = "force-dynamic";

type LegacyAppearance = {
  seasonId: string;
  placement?: number;
  challengeWins?: Array<{ episodeId: string; name: string }>;
  miniChallengeWins?: Array<{ episodeId: string; name?: string }>;
  lipSyncWins?: Array<{ episodeId: string; song: string }>;
  lipSyncLosses?: Array<{ episodeId: string; song: string }>;
  disqualified?: boolean;
  quit?: boolean;
  reentered?: boolean;
};

type LegacyQueen = {
  id: string;
  name: string;
  origin: { countries?: string[] } | null;
  appearances: LegacyAppearance[];
};

type Participation = {
  id: string;
  season_id: string;
  final_placement: string | null;
};

type CatalogSeason = {
  id: string;
  franchise_id: string;
  season_number: number;
  year: number | null;
  name: string;
  poster_url: string | null;
};

export default async function DragRaceQueenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;

  let queenId = id;
  let legacyIds: string[] = [];
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

  if (!isUuid) {
    const { data: crosswalk } = await db.from("drag_race_catalog_legacy_crosswalk")
      .select("catalog_entity_id")
      .eq("legacy_entity_type", "QUEEN")
      .eq("legacy_id", id)
      .eq("match_status", "MATCHED")
      .maybeSingle();
    if (crosswalk?.catalog_entity_id) queenId = crosswalk.catalog_entity_id;
    else {
      const { data: legacy } = await db.from("drag_race_queens")
        .select("id,name,origin,appearances")
        .eq("id", id)
        .maybeSingle() as { data: LegacyQueen | null };
      if (!legacy) notFound();
      const { data: possibleCrosswalk } = await db.from("drag_race_catalog_legacy_crosswalk")
        .select("catalog_entity_id")
        .eq("legacy_entity_type", "QUEEN")
        .eq("legacy_id", id)
        .maybeSingle();
      if (!possibleCrosswalk?.catalog_entity_id) notFound();
      queenId = possibleCrosswalk.catalog_entity_id;
    }
  }

  const { data: queen } = await db.from("drag_race_catalog_queens")
    .select("id,name,aliases,image_url,image_source_url,metadata")
    .eq("id", queenId)
    .maybeSingle();
  if (!queen) notFound();

  const { data: crosswalkRows } = await db.from("drag_race_catalog_legacy_crosswalk")
    .select("legacy_id")
    .eq("legacy_entity_type", "QUEEN")
    .eq("catalog_entity_id", queenId)
    .eq("match_status", "MATCHED");
  legacyIds = (crosswalkRows ?? []).map((row) => row.legacy_id);

  const [participationResult, legacyResult] = await Promise.all([
    db.from("drag_race_catalog_participations")
      .select("id,season_id,final_placement")
      .eq("queen_id", queenId),
    legacyIds.length
      ? db.from("drag_race_queens").select("id,name,origin,appearances").in("id", legacyIds)
      : Promise.resolve({ data: [] as LegacyQueen[] }),
  ]);

  const participations = (participationResult.data ?? []) as Participation[];
  const seasonIds = [...new Set(participations.map((item) => item.season_id))];
  const { data: seasonRows } = seasonIds.length
    ? await db.from("drag_race_catalog_seasons")
        .select("id,franchise_id,season_number,year,name,poster_url")
        .in("id", seasonIds)
    : { data: [] as CatalogSeason[] };

  const franchiseIds = [...new Set((seasonRows ?? []).map((season) => season.franchise_id))];
  const { data: franchiseRows } = franchiseIds.length
    ? await db.from("drag_race_catalog_franchises").select("id,name").in("id", franchiseIds)
    : { data: [] as { id: string; name: string }[] };

  const seasonMap = new Map((seasonRows ?? []).map((season) => [season.id, season]));
  const franchiseMap = new Map((franchiseRows ?? []).map((franchise) => [franchise.id, franchise.name]));
  const legacyAppearances = (legacyResult.data ?? []).flatMap((row) => (row.appearances ?? []) as LegacyAppearance[]);
  const totalChallengeWins = legacyAppearances.reduce((sum, appearance) => sum + (appearance.challengeWins?.length ?? 0), 0);
  const totalMiniWins = legacyAppearances.reduce((sum, appearance) => sum + (appearance.miniChallengeWins?.length ?? 0), 0);
  const totalLipWins = legacyAppearances.reduce((sum, appearance) => sum + (appearance.lipSyncWins?.length ?? 0), 0);
  const totalLipLosses = legacyAppearances.reduce((sum, appearance) => sum + (appearance.lipSyncLosses?.length ?? 0), 0);
  const seasonWins = participations.filter((item) => /^winner$/i.test(item.final_placement ?? "")).length;
  const legacyOrigin = (legacyResult.data ?? []).find((row) => row.origin?.countries?.length)?.origin;
  const countries = legacyOrigin?.countries ?? [];
  const metadata = queen.metadata as Record<string, unknown> | null;
  const sourceUrl = typeof queen.image_source_url === "string"
    ? queen.image_source_url
    : typeof metadata?.source_url === "string" ? metadata.source_url : null;

  const career = participations
    .map((participation) => ({ participation, season: seasonMap.get(participation.season_id) }))
    .filter((item): item is { participation: Participation; season: CatalogSeason } => Boolean(item.season))
    .sort((a, b) => {
      const franchiseA = franchiseMap.get(a.season.franchise_id) ?? "";
      const franchiseB = franchiseMap.get(b.season.franchise_id) ?? "";
      return franchiseA.localeCompare(franchiseB) || a.season.season_number - b.season.season_number;
    });

  return (
    <main className="drag-race-page drag-queen-profile drag-race-pop-queen">
      <Link className="drag-back" href="/drag-race/track-record"><ArrowLeft size={16} /> Track Record</Link>
      <header className="drag-queen-profile-head drag-race-pop-queen-head">
        <Image
          src={queen.image_url ?? ("/api/drag-race/queen-image?id=" + encodeURIComponent(queen.id))}
          alt={queen.name}
          width={180}
          height={180}
          unoptimized
        />
        <div>
          <span>DRAG RACE · QUEEN PROFILE</span>
          <h1>{queen.name}</h1>
          {queen.aliases?.length > 0 && <p>Alias: {queen.aliases.join(" · ")}</p>}
          {countries.length > 0 && <p>Origini: {countries.join(" · ")}</p>}
          {sourceUrl && <a href={sourceUrl} target="_blank" rel="noreferrer">Fonte dell&apos;immagine</a>}
          <CatalogReportButton entityType="QUEEN" entityId={queen.id} entityName={queen.name} sourceUrl={sourceUrl} sourceVersion={typeof metadata?.source_version === "string" ? metadata.source_version : null} />
        </div>
      </header>

      <section className="drag-queen-stats drag-race-pop-queen-stats">
        <div><strong>{participations.length}</strong><small>Stagioni</small></div>
        <div><strong>{seasonWins}</strong><small>Vittorie</small></div>
        <div><strong>{totalChallengeWins}</strong><small>Challenge win</small></div>
        <div><strong>{totalMiniWins}</strong><small>Mini challenge</small></div>
        <div><strong>{totalLipWins}</strong><small>Lipsync vinti</small></div>
        <div><strong>{totalLipLosses}</strong><small>Lipsync persi</small></div>
      </section>

      <section className="drag-track-section drag-race-pop-career">
        <div className="drag-track-section-head">
          <div><span>CAREER HISTORY</span><h2>Partecipazioni</h2></div>
          <Trophy size={22} />
        </div>
        {career.length ? (
          <div className="drag-queen-season-list">
            {career.map(({ participation, season }) => {
              const placement = participation.final_placement;
              const isWinner = /^winner$/i.test(placement ?? "");
              const isRunnerUp = /runner.?up/i.test(placement ?? "");
              return (
                <article className="drag-race-pop-season-card" key={participation.id}>
                  <SeasonCatalogPoster seasonId={season.id} title={season.name} />
                  <div className="drag-queen-season-main">
                    <strong>{season.name}</strong>
                    <small>{franchiseMap.get(season.franchise_id) ?? "Drag Race"}{season.year ? " · " + season.year : ""}</small>
                  </div>
                  <div className="drag-queen-season-badges">
                    {isWinner ? <span className="is-winner"><Trophy size={12} /> Vincitrice</span>
                      : isRunnerUp ? <span>Runner-up</span>
                      : placement ? <span>{placement}</span> : null}
                  </div>
                  <div className="drag-queen-season-metrics">
                    <span><Star size={12} /> Dati competitivi da catalogo</span>
                    <span><Music size={12} /> {legacyAppearances.find((appearance) => appearance.seasonId === season.id)?.lipSyncWins?.length ?? 0} lipsync vinti</span>
                    <span><Mic2 size={12} /> {legacyAppearances.find((appearance) => appearance.seasonId === season.id)?.lipSyncLosses?.length ?? 0} lipsync persi</span>
                  </div>
                </article>
              );
            })}
          </div>
        ) : <div className="drag-track-empty">Nessuna partecipazione disponibile nel catalogo.</div>}
      </section>
    </main>
  );
}
