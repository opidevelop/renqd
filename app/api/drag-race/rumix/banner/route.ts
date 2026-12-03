import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";

export async function GET() {
  const access = await getRumixAccess(["OWNER", "ADMIN", "MODERATOR", "USER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  const { data: settings } = await supabase.from("drag_race_rumix_banner_settings").select("left_queen_id,right_queen_id").eq("singleton", true).maybeSingle();
  const ids = [settings?.left_queen_id, settings?.right_queen_id].filter(Boolean) as string[];
  const { data: queens } = ids.length ? await supabase.from("drag_race_catalog_queens").select("id,name,image_url").in("id", ids) : { data: [] };
  const lookup = new Map((queens ?? []).map((queen) => [queen.id, queen]));
  return NextResponse.json({
    left: settings?.left_queen_id ? lookup.get(settings.left_queen_id) ?? null : null,
    right: settings?.right_queen_id ? lookup.get(settings.right_queen_id) ?? null : null,
  });
}

export async function POST(request: Request) {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase, user } = access;
  const body = await request.json().catch(() => null);
  const leftQueenId = typeof body?.leftQueenId === "string" ? body.leftQueenId : null;
  const rightQueenId = typeof body?.rightQueenId === "string" ? body.rightQueenId : null;
  const ids = [leftQueenId, rightQueenId].filter(Boolean) as string[];
  if (ids.length) {
    const { data: queens, error } = await supabase.from("drag_race_catalog_queens").select("id,identity_status").in("id", ids);
    if (error || (queens ?? []).length !== ids.length || (queens ?? []).some((queen) => queen.identity_status !== "VERIFIED")) {
      return NextResponse.json({ error: "Seleziona Queen verificate nel catalogo." }, { status: 400 });
    }
  }
  const { error } = await supabase.from("drag_race_rumix_banner_settings").update({
    left_queen_id: leftQueenId,
    right_queen_id: rightQueenId,
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  }).eq("singleton", true);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
