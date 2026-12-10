import { NextResponse } from "next/server";
import { normalizePokemonName } from "@/lib/pokemon/catalog";

export const revalidate = 86400;

type SmogonUsageFile = {
  info?: { metagame?: string; "number of battles"?: number };
  data?: Record<string, { usage?: number; "Raw count"?: number }>;
};

function monthOffset(offset: number) {
  const date = new Date();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - offset);
  return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0");
}

export async function GET() {
  for (let offset = 1; offset <= 3; offset += 1) {
    const month = monthOffset(offset);
    const source = "https://www.smogon.com/stats/" + month + "/chaos/gen9ou-0.json";
    try {
      const response = await fetch(source, { next: { revalidate: 86400 } });
      if (!response.ok) continue;
      const payload = await response.json() as SmogonUsageFile;
      const entries = Object.entries(payload.data ?? {}).map(([name, stats]) => ({
        name: normalizePokemonName(name),
        usage: Number(stats.usage ?? stats["Raw count"] ?? 0),
      })).filter(entry => entry.name && Number.isFinite(entry.usage));
      entries.sort((a, b) => b.usage - a.usage);
      const ranks: Record<string, number> = {};
      entries.forEach((entry, index) => { ranks[entry.name] = index + 1; });
      if (entries.length) {
        return NextResponse.json({
          month,
          format: payload.info?.metagame ?? "Gen 9 OU",
          battles: payload.info?.["number of battles"] ?? null,
          snapshotSize: entries.length,
          ranks,
          source,
        }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
      }
    } catch {
      // Try the previous complete monthly snapshot.
    }
  }
  return NextResponse.json({ error: "Usage snapshot non disponibile." }, { status: 503 });
}
