import { createClient } from "@/lib/supabase/server";
import { GuessThemAllGame } from "@/components/drag-race/guess-them-all-game";

export const dynamic = "force-dynamic";

const FALLBACK_FLAGS: Record<string, string> = {
  US: "🇺🇸", AS: "🇺🇸", UK: "🇬🇧", UKVTW: "🌍", DE: "🇩🇪", FR: "🇫🇷",
  NL: "🇳🇱", BE: "🇧🇪", SE: "🇸🇪", ES: "🇪🇸", ESAS: "🇪🇸", GAS: "🌍",
  CA: "🇨🇦", CVTW: "🌍", CAS: "🇨🇦", DU: "🇦🇺🇳🇿", DUVTW: "🌍",
  TH: "🇹🇭", PH: "🇵🇭", PHSR: "🇵🇭", IT: "🇮🇹", BR: "🇧🇷", MX: "🇲🇽",
  MXLR: "🌎", FRAS: "🇫🇷",
};

type Participation = { queen_id: string; season_id: string; final_placement: string | null };

export default async function GuessThemAllPage() {
  const db = await createClient();
  const [franchiseResult, seasonResult, queenResult] = await Promise.all([
    db.from("drag_race_catalog_franchises")
      .select("id,name,sort_order,usage_count,country_name,flag_emoji,metadata")
      .order("usage_count", { ascending: false })
      .order("name", { ascending: true }),
    db.from("drag_race_catalog_seasons")
      .select("id,franchise_id,season_number,name,year")
      .order("season_number"),
    db.from("drag_race_catalog_queens")
      .select("id,name,aliases,image_url")
      .order("name"),
  ]);

  if (franchiseResult.error || seasonResult.error || queenResult.error) {
    throw new Error("Il catalogo Drag Race non è disponibile al momento.");
  }

  // Supabase/PostgREST can cap a response at 1,000 rows even when a wider
  // range is requested. Fetch participation rows in deterministic pages so
  // late workbook rows are not silently omitted from the game catalog.
  const participationRows: Participation[] = [];
  const participationPageSize = 500;
  for (let offset = 0; ; offset += participationPageSize) {
    const { data, error } = await db
      .from("drag_race_catalog_participations")
      .select("queen_id,season_id,final_placement")
      .order("id", { ascending: true })
      .range(offset, offset + participationPageSize - 1);
    if (error) {
      throw new Error("Non è stato possibile caricare tutte le partecipazioni Drag Race.");
    }
    const page = (data ?? []) as Participation[];
    participationRows.push(...page);
    if (page.length < participationPageSize) break;
  }

  const franchiseRows = franchiseResult.data ?? [];
  const codeByFranchiseId = new Map<string, string>();
  const franchises = franchiseRows.flatMap((item) => {
    const metadata = item.metadata as Record<string, unknown> | null;
    const code = typeof metadata?.legacy_code === "string" ? metadata.legacy_code : "";
    if (!code) return [];
    codeByFranchiseId.set(item.id, code);
    return [{
      code,
      name: item.name,
      region: item.country_name ?? "International",
      flag: item.flag_emoji ?? FALLBACK_FLAGS[code] ?? "🌍",
      usage_count: item.usage_count ?? 0,
    }];
  });

  const franchiseOrder = new Map(franchiseRows.map((item, index) => {
    const metadata = item.metadata as Record<string, unknown> | null;
    return [typeof metadata?.legacy_code === "string" ? metadata.legacy_code : "", index] as const;
  }));

  const seasons = (seasonResult.data ?? [])
    .flatMap((item) => {
      const franchiseCode = codeByFranchiseId.get(item.franchise_id);
      if (!franchiseCode) return [];
      return [{
        id: item.id,
        franchise_code: franchiseCode,
        season_number: item.season_number,
        name: item.name,
        year: item.year ?? null,
      }];
    })
    .sort((a, b) =>
      (franchiseOrder.get(a.franchise_code) ?? 999) - (franchiseOrder.get(b.franchise_code) ?? 999)
      || a.season_number - b.season_number,
    );

  const seasonById = new Map(seasons.map((season) => [season.id, season]));
  const appearancesByQueen = new Map<string, { seasonId: string; placement: string | null }[]>();
  const franchiseCodesByQueen = new Map<string, string[]>();

  for (const row of participationRows) {
    const season = seasonById.get(row.season_id);
    if (!season) continue;
    const appearances = appearancesByQueen.get(row.queen_id) ?? [];
    appearances.push({ seasonId: row.season_id, placement: row.final_placement });
    appearancesByQueen.set(row.queen_id, appearances);
    const codes = franchiseCodesByQueen.get(row.queen_id) ?? [];
    if (!codes.includes(season.franchise_code)) codes.push(season.franchise_code);
    franchiseCodesByQueen.set(row.queen_id, codes);
  }

  const queens = (queenResult.data ?? []).map((item) => {
    const appearances = appearancesByQueen.get(item.id) ?? [];
    const first = appearances
      .map((appearance) => seasonById.get(appearance.seasonId))
      .filter((season): season is NonNullable<typeof season> => Boolean(season))
      .sort((a, b) =>
        (franchiseOrder.get(a.franchise_code) ?? 999) - (franchiseOrder.get(b.franchise_code) ?? 999)
        || a.season_number - b.season_number,
      )[0];

    return {
      id: item.id,
      name: item.name,
      aliases: item.aliases ?? [],
      image_url: item.image_url ?? ("/api/drag-race/queen-image?id=" + encodeURIComponent(item.id)),
      franchiseCodes: franchiseCodesByQueen.get(item.id) ?? [],
      firstSeason: first?.season_number ?? 999,
      primaryFranchiseCode: first?.franchise_code ?? "",
      primarySeasonId: first?.id ?? "",
      appearances,
    };
  });

  return <GuessThemAllGame franchises={franchises} seasons={seasons} queens={queens} />;
}
