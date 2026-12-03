import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";

export async function POST(request: Request) {
  const access = await getRumixAccess(["OWNER", "ADMIN"]);
  if ("response" in access) return access.response;
  const { supabase, user } = access;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Dati del verso non validi." }, { status: 400 });

  const songCode = typeof body.songCode === "string" ? body.songCode.trim().toUpperCase() : "";
  const queenId = typeof body.queenId === "string" ? body.queenId : "";
  const startSeconds = Number(body.startSeconds);
  const endSeconds = Number(body.endSeconds);
  const lyrics = typeof body.lyrics === "string" ? body.lyrics.trim() : "";
  if (!songCode || !queenId || !Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || startSeconds < 0 || endSeconds <= startSeconds || !lyrics || lyrics.length > 5000) {
    return NextResponse.json({ error: "Compila tutti i campi obbligatori. Gli intervalli devono essere validi e le lyrics non possono superare 5.000 caratteri." }, { status: 400 });
  }

  const { data: song, error: songError } = await supabase.from("drag_race_rumix_songs")
    .select("id,song_code,title,year,franchise_id,season_id,duration_seconds,deleted_at")
    .eq("song_code", songCode).is("deleted_at", null).maybeSingle();
  if (songError || !song) return NextResponse.json({ error: "ID CANZONE non presente nel catalogo. L'OWNER deve prima creare la canzone/versione." }, { status: 404 });

  const { data: queen, error: queenError } = await supabase.from("drag_race_catalog_queens")
    .select("id,name,identity_status").eq("id", queenId).maybeSingle();
  if (queenError || !queen || queen.identity_status !== "VERIFIED") return NextResponse.json({ error: "Queen non valida o non verificata nel catalogo." }, { status: 400 });

  const { data: participation, error: participationError } = await supabase.from("drag_race_catalog_participations")
    .select("id").eq("queen_id", queenId).eq("season_id", song.season_id).maybeSingle();
  if (participationError || !participation) return NextResponse.json({ error: "La Queen selezionata non appartiene al cast della stagione associata alla canzone." }, { status: 400 });
  if (song.duration_seconds && endSeconds > Number(song.duration_seconds)) return NextResponse.json({ error: "Il secondo finale supera la durata della traccia." }, { status: 400 });

  const { data: duplicate } = await supabase.from("drag_race_rumix_verses")
    .select("id").eq("song_id", song.id).eq("queen_id", queenId).is("deleted_at", null).maybeSingle();
  if (duplicate) return NextResponse.json({ error: "Esiste già un verso con la stessa Queen e lo stesso intervallo audio." }, { status: 409 });

  const { data: verse, error } = await supabase.from("drag_race_rumix_verses").insert({
    song_id: song.id,
    queen_id: queenId,
    start_seconds: startSeconds,
    end_seconds: endSeconds,
    lyrics,
    created_by: user.id,
    updated_by: user.id,
  }).select("id,song_id,queen_id,start_seconds,end_seconds,lyrics,created_at").single();
  if (error || !verse) return NextResponse.json({ error: error?.message ?? "Impossibile salvare il verso." }, { status: 500 });
  return NextResponse.json({ ok: true, verse }, { status: 201 });
}


export async function DELETE(request: Request) {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase, user } = access;
  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "ID verso mancante." }, { status: 400 });
  const { data, error } = await supabase.from("drag_race_rumix_verses").update({ deleted_at: new Date().toISOString(), deleted_by: user.id, updated_by: user.id }).eq("id", id).is("deleted_at", null).select("id").maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Verso non trovato o già eliminato." }, { status: 404 });
  return NextResponse.json({ ok: true, softDeleted: true });
}
