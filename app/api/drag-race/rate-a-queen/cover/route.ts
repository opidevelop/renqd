import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

  const rawFirstId = new URL(request.url).searchParams.get("seasonIds")?.split(",")[0] ?? "";
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidPattern.test(rawFirstId)) return new NextResponse("Bad request", { status: 400 });

  const { data: season, error } = await db.from("drag_race_catalog_seasons")
    .select("poster_url").eq("id", rawFirstId).maybeSingle();
  if (error) return new NextResponse("Catalog unavailable", { status: 503 });

  const posterUrl = safeImage(season?.poster_url);
  if (!posterUrl) return new NextResponse("Season poster unavailable", { status: 404 });

  return NextResponse.redirect(posterUrl, {
    status: 302,
    headers: { "Cache-Control": "private, max-age=3600" },
  });
}
