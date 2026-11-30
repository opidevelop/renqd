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

async function commonsCandidates(name: string): Promise<Candidate[]> {
  try {
    const params = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: 'filetype:bitmap "' + name + '" drag race logo',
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

function chooseImage(candidates: Candidate[], name: string) {
  const target = normalize(name);
  const ranked = candidates.map((candidate) => {
    const { title, info } = candidate;
    const license = info.extmetadata?.LicenseShortName?.value ?? "";
    const description = stripHtml(info.extmetadata?.ImageDescription?.value ?? "");
    const searchable = normalize(title + " " + description);
    if (!allowedLicense(license) || !(info.thumburl || info.url) || !searchable.includes(target)) {
      return { candidate, score: -1 };
    }
    const ratio = info.thumbwidth && info.thumbheight ? info.thumbheight / info.thumbwidth : 0;
    const score =
      (normalize(title).includes(target) ? 6 : 0) +
      (/logo/i.test(title) ? 4 : 0) +
      (/promotional|brand/i.test(title + " " + description) ? 2 : 0) +
      (ratio > 0 && ratio < 1.1 ? 1 : 0);
    return { candidate, score };
  }).filter((item) => item.score >= 0).sort((a, b) => b.score - a.score);
  const best = ranked[0]?.candidate;
  if (!best) return null;
  return { imageUrl: best.info.thumburl ?? best.info.url ?? null, sourceUrl: best.info.descriptionurl ?? null };
}

function fallback(code: string, name: string): string {
  const initials = code.replace(/[^A-Z0-9]/g, "").slice(0, 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="840" viewBox="0 0 640 840"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#211326"/><stop offset=".55" stop-color="#87376f"/><stop offset="1" stop-color="#ef4ca5"/></linearGradient></defs><rect width="640" height="840" rx="30" fill="url(#g)"/><circle cx="540" cy="120" r="220" fill="#fff" opacity=".08"/><circle cx="70" cy="780" r="210" fill="#fff" opacity=".08"/><text x="48" y="255" font-family="Arial,sans-serif" font-size="118" font-weight="900" fill="#fff" opacity=".96">${initials}</text><text x="52" y="355" font-family="Arial,sans-serif" font-size="30" font-weight="800" fill="#fff">${name.replace(/[<>&"']/g, "")}</text><path d="M52 430h536" stroke="#fff" opacity=".38" stroke-width="2"/><text x="54" y="510" font-family="Arial,sans-serif" font-size="17" letter-spacing="5" fill="#ffe4f1">RENQD × DRAG RACE</text><text x="54" y="760" font-family="Arial,sans-serif" font-size="13" letter-spacing="4" fill="#ffe4f1">THE HERSTORY CONTINUES</text></svg>`;
}

export async function GET(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { data: profile } = await db.from("profiles").select("status").eq("id", user.id).maybeSingle();
  if (profile?.status !== "APPROVED") return new NextResponse("Forbidden", { status: 403 });

  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  const source = params.get("source") === "1";
  if (!code || code.length > 64) return new NextResponse("Bad request", { status: 400 });

  const { data: crosswalk } = await db.from("drag_race_catalog_legacy_crosswalk")
    .select("catalog_entity_id")
    .eq("legacy_entity_type", "FRANCHISE")
    .eq("legacy_id", code)
    .eq("match_status", "MATCHED")
    .maybeSingle();

  let name = "";
  let imageUrl: string | null = null;

  if (crosswalk?.catalog_entity_id) {
    const { data: franchise } = await db.from("drag_race_catalog_franchises")
      .select("name,image_url")
      .eq("id", crosswalk.catalog_entity_id)
      .maybeSingle();
    if (franchise) {
      name = franchise.name;
      imageUrl = safeHttpUrl(franchise.image_url);
    }
  }

  if (!name) {
    const { data: catalogFranchise } = await db.from("drag_race_catalog_franchises")
      .select("id,name,image_url")
      .filter("metadata->>legacy_code", "eq", code)
      .maybeSingle();
    if (catalogFranchise) {
      name = catalogFranchise.name;
      imageUrl = safeHttpUrl(catalogFranchise.image_url);
    }
  }

  if (!name && code.startsWith("catalog-")) {
    const catalogId=code.slice("catalog-".length);
    if(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(catalogId)){
      const {data:catalogFranchise}=await db.from("drag_race_catalog_franchises").select("name,image_url").eq("id",catalogId).maybeSingle();
      if(catalogFranchise){name=catalogFranchise.name;imageUrl=safeHttpUrl(catalogFranchise.image_url);}
    }
  }

  if (!name) {
    const { data: legacy } = await db.from("drag_race_franchises")
      .select("name,image_url")
      .eq("code", code)
      .maybeSingle();
    if (!legacy) return new NextResponse("Not found", { status: 404 });
    name = legacy.name;
    imageUrl = safeHttpUrl(legacy.image_url);
  }

  if (imageUrl) return NextResponse.redirect(imageUrl, { headers });

  const image = chooseImage(await commonsCandidates(name), name);
  if (source) {
    const destination = safeHttpUrl(image?.sourceUrl);
    return destination
      ? NextResponse.redirect(destination, { headers })
      : new NextResponse("Source unavailable", { status: 404 });
  }
  if (image?.imageUrl) return NextResponse.redirect(image.imageUrl, { headers });

  return new NextResponse(fallback(code, name), {
    status: 200,
    headers: { ...headers, "Content-Type": "image/svg+xml; charset=utf-8" },
  });
}
