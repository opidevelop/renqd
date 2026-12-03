import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";
import { fetchAllRows } from "@/lib/drag-race/rumix-data";

export async function GET() {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  try {
    const [verses, songs, queens] = await Promise.all([
      fetchAllRows((from,to)=>supabase.from("drag_race_rumix_verses").select("id,song_id,queen_id,start_seconds,end_seconds,lyrics,deleted_at").not("deleted_at","is",null).order("deleted_at",{ascending:false}).range(from,to)),
      fetchAllRows((from,to)=>supabase.from("drag_race_rumix_songs").select("id,song_code,title").range(from,to)),
      fetchAllRows((from,to)=>supabase.from("drag_race_catalog_queens").select("id,name").range(from,to)),
    ]);
    const songMap = new Map(songs.map((song) => [song.id, song]));
    const queenMap = new Map(queens.map((queen) => [queen.id, queen]));
    return NextResponse.json({ verses: verses.map((verse) => ({ ...verse, song: songMap.get(verse.song_id) ?? null, queen: queenMap.get(verse.queen_id) ?? null })) });
  } catch {
    return NextResponse.json({ error: "Impossibile caricare il cestino Rumix." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase, user } = access;
  const body = await request.json().c¶»§q«^