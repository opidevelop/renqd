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
      const songMap = new Map(songs.map((song) => [song.id, song]));
      const queenMap = new Map(queens.map((queen) => [queen.id, queen]));
      const franchiseMap = new Map(franchises.map((franchise) => [franchise.id, franchise]));
      const seasonMap = new Map(seasons.map((season) => [season.id, season]));
      rows = verses.flatMap((verse) => {
        const song = songMap.get(verse.song_id);
        const queen = queenMap.get(verse.queen_id);
        if (!song || !queen) return [];
        return [{
          songCode: song.song_code, queen: queen.name, song: song.title, year: song.year,
          franchise: franchiseMap.get(song.franchise_id)?.name ?? "",
          season: seasonMap.get(song.season_id)?.name ?? "",
          startSeconds: Number(verse.start_seconds), endSeconds: Number(verse.end_seconds),
          lyrics: verse.lyrics, verseId: verse.id,
        }];
      });
    } catch {
      return NextResponse.json({ error: "Impossibile generare l'Excel aggiornato." }, { status: 500 });
    }
  }
  const bytes = createRumixVersesWorkbook(rows);
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${template ? "Template_Rumix_Verses.xlsx" : "Rumix_Verses_Aggiornato.xlsx"}"`,
      "Cache-Control": "no-store",
    },
  });
}
