import { createClient } from "@/lib/supabase/server";
import { RateAQueenHub } from "@/components/drag-race/rate-a-queen-hub";

export const dynamic = "force-dynamic";

const FALLBACK_FLAGS: Record<string, string> = {
  US: "🇺🇸", AS: "🇺🇸", UK: "🇬🇧", UKVTW: "🌍", DE: "🇩🇪", FR: "🇫🇷",
  NL: "🇳🇱", BE: "🇧🇪", SE: "🇸🇪", ES: "🇪🇸", ESAS: "🇪🇸", GAS: "🌍",
  CA: "🇨🇦", CVTW: "🌍", CAS: "🇨🇦", DU: "🇦🇺🇳🇿", DUVTW: "🌍",
  TH: "🇹🇭", PH: "🇵🇭", PHSR: "🇵🇭", IT: "🇮🇹", BR: "🇧🇷", MX: "🇲🇽",
  MXLR: "🌎", FRAS: "🇫🇷",
};

type Participation = { id: string; queen_id: string; season_id: string; image_url: string | null };

export default async function RateAQueenPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data: profile } = await db.from("profiles").select("status").eq("id", user.id).maybeSingle();
  if (profile?.status !== "APPROVED") return null;

  const [franchiseResult, seasonResult, queenResult] = await Promise.all([
    db.from("drag_race_catalog_franchises")
      .select("id,name,sort_order,usage_count,country_name,flag_emoji,metadata")
      .order("usage_count", { ascending: false }).order("name", { ascending: true }),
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

  const participationRows: Participation[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await db.from("drag_race_catalog_participations")
      .select("id,queen_id,season_id,image_url")
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error("Non è stato possibile caricare tutte le partecipazioni Drag Race.");
    const page = (data ?? []) as Participation[];
    participationRows.push(...page);
    if (page.length < pageSize) break;
  }

  const franchiseRows = franchiseResult.data ?? [];
  const franchises = franchiseRows.map((item) => {
    const metadata = item.metadata as Record<string, unknown> | null;
    const code = typeof metadata?.legacy_code === "string" ? metadata.legacy_code : "catalog-" + item.id;
    return {
      code,
      name: item.name,
      region: item.country_name ?? "International",
      flag: item.flag_emoji ?? FALLBACK_FLAGS[code] ?? "🌍",
      usage_count: item.usage_count ?? 0,
    };
  });
  const franchiseOrder = new Map(franchises.map((item, index) => [item.code, index] as const));
  const codeByFranchiseId = new Map(franchiseRows.map((item) => {
    const metadata = item.metadata as Record<string, unknown> | null;
    return [item.id, typeof metadata?.legacy_code === "string" ? metadata.legacy_code : "catalog-" + item.id] as const;
  }));
  const seasons = (seasonResult.data ?? []).map((item) => ({
    id: item.id,
    franchise_code: codeByFranchiseId.get(item.franchise_id) ?? "catalog-" + item.franchise_id,
    season_number: item.season_number,
    name: item.name,
    year: item.year ?? null,
  })).sort((a, b) =>
    (franchiseOrder.get(a.franchise_code) ?? 999) - (franchiseOrder.get(b.franchise_code) ?? 999)
    || a.season_number - b.season_number,
  );
  const queens = (queenResult.data ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    aliases: item.aliases ?? [],
    image_url: item.image_url ?? ("/api/drag-race/queen-image?id=" + encodeURIComponent(item.id)),
  }));

  return <RateAQueenHub franchises={franchises} seasons={seasons} queens={queens} participations={participationRows} />;
}
