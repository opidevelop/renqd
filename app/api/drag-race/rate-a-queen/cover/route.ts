import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function escapeXml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char] ?? char);
}
function safeImage(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { data: profile } = await db.from("profiles").select("status").eq("id", user.id).maybeSingle();
  if (profile?.status !== "APPROVED") return new NextResponse("Forbidden", { status: 403 });
  const params = new URL(request.url).searchParams;
  const rawIds = (params.get("seasonIds") ?? "").split(",").filter(Boolean);
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const ids = [...new Set(rawIds.filter((id) => uuidPattern.test(id)))].slice(0, 90);
  if (!ids.length) return new NextResponse("Bad request", { status: 400 });
  const { data: seasons, error } = await db.from("drag_race_catalog_seasons")
    .select("id,name,season_number,year,franchise_id,poster_url").in("id", ids);
  if (error) return new NextResponse("Catalog unavailable", { status: 503 });
  const franchiseIds = [...new Set((seasons ?? []).map((season) => season.franchise_id))];
  const { data: franchises } = franchiseIds.length
    ? await db.from("drag_race_catalog_franchises").select("id,name").in("id", franchiseIds)
    : { data: [] };
  const franchiseMap = new Map((franchises ?? []).map((item) => [item.id, item.name]));
  const seasonMap = new Map((seasons ?? []).map((item) => [item.id, item]));
  const ordered = ids.flatMap((id) => {
    const season = seasonMap.get(id);
    if (!season) return [];
    return [{ ...season, franchiseName: franchiseMap.get(season.franchise_id) ?? "Drag Race" }];
  });
  const posters = ordered.slice(0, 6);
  const cardMarkup = posters.map((season, index) => {
    const x = 690 + index * 75;
    const y = 90 + (index % 2) * 24;
    const width = 190;
    const height = 365;
    const rotation = (index - (posters.length - 1) / 2) * 4;
    const image = safeImage(season.poster_url);
    const clipId = "poster-" + index;
    const label = escapeXml(season.franchiseName + " · " + (season.name.split("·").map((part: string) => part.trim()).filter(Boolean).pop() ?? season.name));
    return '<clipPath id="' + clipId + '"><rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" rx="16"/></clipPath>' +
      '<g transform="rotate(' + rotation + " " + (x + width / 2) + " " + (y + height / 2) + ')">' +
      (image ? '<image href="' + escapeXml(image) + '" x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + clipId + ')"/>' : '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" rx="16" fill="#6c315e"/>') +
      '<rect x="' + x + '" y="' + (y + height - 58) + '" width="' + width + '" height="58" fill="#130f19" opacity=".82"/>' +
      '<text x="' + (x + 12) + '" y="' + (y + height - 22) + '" fill="#fff" font-family="Arial,sans-serif" font-size="12" font-weight="700">' + label.slice(0, 30) + '</text></g>';
  }).join("");
  const more = ordered.length > 6 ? '<text x="1090" y="500" fill="#fff" font-family="Arial,sans-serif" font-size="26" font-weight="900">+' + (ordered.length - 6) + '</text>' : "";
  const labels = ordered.slice(0, 3).map((season) => escapeXml(season.franchiseName + " · " + (season.name.split("·").map((part: string) => part.trim()).filter(Boolean).pop() ?? season.name))).join("  /  ");
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">' +
    '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#130f19"/><stop offset=".58" stop-color="#43213e"/><stop offset="1" stop-color="#a43d77"/></linearGradient><radialGradient id="glow"><stop stop-color="#ef9dc6" stop-opacity=".45"/><stop offset="1" stop-color="#ef9dc6" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="1200" height="630" fill="url(#bg)"/><circle cx="270" cy="320" r="370" fill="url(#glow)"/>' +
    '<text x="64" y="105" fill="#f3b4d2" font-family="Arial,sans-serif" font-size="20" font-weight="800" letter-spacing="5">RENQD · DRAG RACE</text>' +
    '<text x="60" y="285" fill="#fff" font-family="Arial,sans-serif" font-size="76" font-weight="900" letter-spacing="-5">RATE-A-</text>' +
    '<text x="60" y="370" fill="#f4a8cc" font-family="Arial,sans-serif" font-size="92" font-weight="900" letter-spacing="-6">QUEEN</text>' +
    '<path d="M64 420h470" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>' +
    '<text x="64" y="470" fill="#fff" font-family="Arial,sans-serif" font-size="19" font-weight="700">THE CAST IS YOURS.</text>' +
    '<text x="64" y="520" fill="#f5d6e5" font-family="Arial,sans-serif" font-size="13">' + labels.slice(0, 76) + '</text>' +
    cardMarkup + more + '</svg>';
  return new NextResponse(svg, {
    status: 200,
    headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "private, max-age=3600" },
  });
}
