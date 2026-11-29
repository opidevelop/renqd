import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const headers = {
  "Cache-Control": "private, max-age=3600, s-maxage=604800, stale-while-revalidate=86400",
};

type QueenImageRecord = {
  id: string;
  name: string;
  image_url: string | null;
  image_source_url: string | null;
  image_license: string | null;
  metadata: Record<string, unknown>;
};

type LegacyQueenImageRecord = {
  id: string;
  name: string;
  image_url: string | null;
  source_url: string | null;
};

function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    '"': "&quot;",
    "'": "&apos;",
  })[character] ?? character);
}

function fallback(name: string): string {
  const initials = name.split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f9e5ef"/><stop offset="1" stop-color="#ead7e7"/></linearGradient></defs><rect width="600" height="600" rx="48" fill="url(#g)"/><circle cx="300" cy="250" r="150" fill="#fff" opacity=".42"/><text x="300" y="310" text-anchor="middle" font-family="Arial,sans-serif" font-size="145" font-weight="700" fill="#a33e72">${escapeXml(initials)}</text><text x="300" y="510" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" fill="#815a70">${escapeXml(name.slice(0, 36))}</text></svg>`;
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
      .eq("legacy_entity_type", "QUEEN")
      .eq("legacy_id", id)
      .eq("match_status", "MATCHED")
      .maybeSingle();
    if (crosswalk?.catalog_entity_id) {
      catalogId = crosswalk.catalog_entity_id;
    } else {
      const { data: legacyQueen } = await db.from("drag_race_queens")
        .select("id,name,image_url,source_url")
        .eq("id", id)
        .maybeSingle() as { data: LegacyQueenImageRecord | null };
      if (!legacyQueen) return new NextResponse("Not found", { status: 404 });
      const legacyImage = safeHttpUrl(legacyQueen.image_url);
      const legacySource = safeHttpUrl(legacyQueen.source_url);
      if (source) {
        const destination = legacySource ?? legacyImage;
        return destination
          ? NextResponse.redirect(destination, { headers })
          : new NextResponse("Source unavailable", { status: 404 });
      }
      if (legacyImage) return NextResponse.redirect(legacyImage, { headers });
      return new NextResponse(fallback(legacyQueen.name), {
        status: 200,
        headers: { ...headers, "Content-Type": "image/svg+xml; charset=utf-8" },
      });
    }
  }

  const { data: queen, error } = await db.from("drag_race_catalog_queens")
    .select("id,name,image_url,image_source_url,image_license,metadata")
    .eq("id", catalogId)
    .maybeSingle() as { data: QueenImageRecord | null; error: { message: string } | null };

  if (error) return new NextResponse("Catalog unavailable", { status: 503 });
  if (!queen) return new NextResponse("Not found", { status: 404 });

  const imageUrl = safeHttpUrl(queen.image_url);
  const sourceUrl = safeHttpUrl(queen.image_source_url)
    ?? safeHttpUrl(typeof queen.metadata.source_url === "string" ? queen.metadata.source_url : null);

  if (source) {
    const destination = sourceUrl ?? imageUrl;
    return destination
      ? NextResponse.redirect(destination, { headers })
      : new NextResponse("Source unavailable", { status: 404 });
  }

  if (imageUrl) return NextResponse.redirect(imageUrl, { headers });

  return new NextResponse(fallback(queen.name), {
    status: 200,
    headers: { ...headers, "Content-Type": "image/svg+xml; charset=utf-8" },
  });
}
