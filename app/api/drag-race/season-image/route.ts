import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const headers = {
  "Cache-Control": "private, max-age=3600, s-maxage=604800, stale-while-revalidate=86400",
};

type ImageInfo = {
  url?: string;
  thumburl?: string;
  descriptionurl?: string;
  thumbwidth?: number;
  thumbheight?: number;
  extmetadata?: { LicenseShortName?: { value?: string }; ImageDescription?: { value?: string } };
};

type Candidate = { title: string; info: ImageInfo };

function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function normalize(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

function allowedLicense(value: string): boolean {
  const license = value.toLowerCase();
  if (/non.?commercial|no derivatives|\bnd\b|\bnc\b|fair use|all rights reserved/.test(license)) return false;
  return license.startsWith("cc0") || license.includes("public domain") || /^cc by(?:-sa)?\b/.test(license) || license.startsWith("gfdl");
}

async function searchCommons(franchise: string, season: string): Promise<Candidate[]> {
  try {
    const params = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: 'filetype:bitmap "' + franchise + '" "' + season + '" poster',
      gsrnamespace: "6",
      gsrlimit: "40",
      prop: "imageinfo",
      iiprop: "url|extmetadata",
      iiurlwidth: "720",
      format: "json",
    });
    const response = await fetch("https://commons.wikimedia.org/w/api.php?" + params.toString(), {
      headers: { "User-Agent": "Renqd/1.0 (https://renqd.app)" },
      next: { revalidate: 604800 },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return [];
    const payload = await response.json() as { query?: { pages?: Record<string, { title?: string; imageinfo?: ImageInfo[] }> } };
    return Object.values(payload.query?.pages ?? {}).flatMap((page) =>
      (page.imageinfo ?? []).map((info) => ({ title: page.title ?? "", info })),
    );
  } catch {
    return [];
  }
}

function chooseImage(candidates: Candidate[], franchise: string, season: string) {
  const franchiseKey = normalize(franchise);
  const seasonKey = normalize(season);
  const ranked = candidates.map((candidate) => {
    const { title, info } = candidate;
    const license = info.extmetadata?.LicenseShortName?.value ?? "";
    const description = stripHtml(info.extmetadata?.ImageDescription?.value ?? "");
    const searchable = normalize(title + " " + description);
    if (!allowedLicense(license) || !(info.thumburl || info.url)) return { candidate, score: -1 };
    if (!searchable.includes(franchiseKey) || !searchable.includes(seasonKey)) return { candidate, score: -1 };
    const ratio = info.thumbwidth && info.thumbheight ? info.thumbheight / info.thumbwidth : 0;
    const score =
      (normalize(title).includes(franchiseKey) ? 5 : 0) +
      (normalize(title).includes(seasonKey) ? 5 : 0) +
      (/poster|key art|promotional/i.test(title + " " + description) ? 4 : 0) +
      (ratio >= 1.05 ? 3 : 0);
    return { candidate, score };
  }).filter((item) => item.score >= 0).sort((a, b) => b.score - a.score);
  const best = ranked[0]?.candidate;
  if (!best) return null;
  return { imageUrl: best.info.thumburl ?? best.info.url ?? null, sourceUrl: best.info.descriptionurl ?? null };
}

function fallback(franchise: string, season: string, year: number | null): string {
  const safeFranchise = franchise.replace(/[<>&"']/g, "");
  const safeSeason = season.replace(/[<>&"']/g, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 720 960"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#211326"/><stop offset=".52" stop-color="#87376f"/><stop offset="1" stop-color="#ef4ca5"/></linearGradient></defs><rect width="720" height="960" rx="44" fill="url(#g)"/><circle cx="610" cy="150" r="220" fill="#fff" opacity=".07"/><circle cx="60" cy="870" r="250" fill="#fff" opacity=".06"/><text x="58" y="250" fill="#ffc4e3" font-family="Arial,sans-serif" font-size="22" font-weight="700" letter-spacing="5">RENQD · DRAG RACE</text><text x="58" y="440" fill="#fff" font-family="Arial,sans-serif" font-size="58" font-weight="900">${safeFranchise.slice(0, 28)}</text><text x="58" y="550" fill="#fff" font-family="Arial,sans-serif" font-size="72" font-weight="900">${safeSeason.slice(0, 24)}</text><text x="58" y="650" fill="#ffc4e3" font-family="Arial,sans-serif" font-size="30" font-weight="700">${year ?? "SEASON"}</text><path d="M58 730h604" stroke="#fff" stroke-opacity=".35" stroke-width="3"/><text x="58" y="805" fill="#fff" font-family="Arial,sans-serif" font-size="20" letter-spacing="4">THE HERSTORY CONTINUES</text></svg>`;
}

export async function GET(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { data: profile } = await db.from("profiles").select("status").eq("id", user.id).maybeSingle();
  if (profile?.status !== "APPROVED") return new NextResponse("Forbidden", { status: 403 });

  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  const source = params.get("source") === "1";
  if (!id || id.length > 180) return new NextResponse("Bad request", { status: 400 });

  let catalogId = id;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    const { data: crosswalk } = await db.from("drag_race_catalog_legacy_crosswalk")
      .select("catalog_entity_id")
      .eq("legacy_entity_type", "SEASON")
      .eq("legacy_id", id)
      .eq("match_status", "MATCHED")
      .maybeSingle();
    if (crosswalk?.catalog_entity_id) {
      catalogId = crosswalk.catalog_entity_id;
    } else {
      const { data: legacy } = await db.from("drag_race_seasons")
        .select("id,name,season_number,year,franchise_code,poster_url")
        .eq("id", id)
        .maybeSingle();
      if (!legacy) return new NextResponse("Not found", { status: 404 });
      const { data: franchise } = await db.from("drag_race_franchises")
        .select("name").eq("code", legacy.franchise_code).maybeSingle();
      const franchiseName = franchise?.name ?? "Drag Race";
      const poster = safeHttpUrl(legacy.poster_url);
      if (poster) return NextResponse.redirect(poster, { headers });
      const image = chooseImage(await searchCommons(franchiseName, "season " + legacy.season_number), franchiseName, "season " + legacy.season_number);
      if (source) {
        const destination = safeHttpUrl(image?.sourceUrl);
        return destination ? NextResponse.redirect(destination, { headers }) : new NextResponse("Source unavailable", { status: 404 });
      }
      if (image?.imageUrl) return NextResponse.redirect(image.imageUrl, { headers });
      return new NextResponse(fallback(franchiseName, legacy.name, legacy.year), {
        status: 200,
        headers: { ...headers, "Content-Type": "image/svg+xml; charset=utf-8" },
      });
    }
  }

  const { data: season, error } = await db.from("drag_race_catalog_seasons")
    .select("id,name,season_number,year,franchise_id,poster_url")
    .eq("id", catalogId)
    .maybeSingle();
  if (error) return new NextResponse("Catalog unavailable", { status: 503 });
  if (!season) return new NextResponse("Not found", { status: 404 });

  const { data: franchise } = await db.from("drag_race_catalog_franchises")
    .select("name").eq("id", season.franchise_id).maybeSingle();
  const franchiseName = franchise?.name ?? "Drag Race";
  const poster = safeHttpUrl(season.poster_url);
  if (poster) return NextResponse.redirect(poster, { headers });

  const seasonLabel = "season " + season.season_number;
  const image = chooseImage(await searchCommons(franchiseName, seasonLabel), franchiseName, seasonLabel);
  if (source) {
    const destination = safeHttpUrl(image?.sourceUrl);
    return destination ? NextResponse.redirect(destination, { headers }) : new NextResponse("Source unavailable", { status: 404 });
  }
  if (image?.imageUrl) return NextResponse.redirect(image.imageUrl, { headers });

  return new NextResponse(fallback(franchiseName, season.name, season.year), {
    status: 200,
    headers: { ...headers, "Content-Type": "image/svg+xml; charset=utf-8" },
  });
}
