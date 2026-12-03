import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";
import { fetchAllRows } from "@/lib/drag-race/rumix-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await getRumixAccess(["OWNER", "ADMIN", "MODERATOR", "USER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  try {
    const data = await fetchAllRows((from,to)=>supabase.from("drag_race_rumix_archives")
      .select("id,ranking_id,kind,archive_year,title,mode,snapshot,created_at")
      .eq("is_visible", true)
      .order("archive_year", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }).range(from,to));
    return NextResponse.json({ archives: data });
  } catch {
    return NextResponse.json({ error: "Impossibile caricare l'archivio Rumix." }, { status: 500 });
  }
}
