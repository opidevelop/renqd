import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";
import { fetchAllRows } from "@/lib/drag-race/rumix-data";
import { createRumixVersesWorkbook, type RumixWorkbookRow } from "@/lib/drag-race/rumix-xlsx";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  const template = new URL(request.url).searchParams.get("template") === "1";
  let rows: RumixWorkbookRow[] = [];
  if (!template) {
    try {
      const [verses, songs, queens, franchises, seasons] = await Promise.all([
        fetchAllRows((from,to)=>supabase.from("drag_race_rumix_verses").select("id,song_id,queen_id,start_seconds,end_seconds,lyrics").is("deleted_at",null).order("created_at").range(from,to)),
        fetchAllRows((from,to)=>supabase.from("drag_race_rumix_songs").select("id,song_code,title,year,franchise_id,season_id").is("deleted_at",null).range(from,to)),
        fetchAllRows((from,to)=>supabase.from("drag_race_catalog_queens").select("id,name").range(from,to)),
        fetchAllRows((from,to)=>supabase.from("drag_race_catalog_franchises").select("id,name").range(from,to)),
        fetchAllRows((from,to)=>supabase.from("drag_race_catalog_seasons").select("id,name,season_number").range(from,to)),
      ]);
      const songMap = new Map(songs.map((song¶»§q«^