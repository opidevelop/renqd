import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";
import { createRumixReadUrl, getRumixR2Storage } from "@/lib/drag-race/rumix-r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const access = await getRumixAccess(["OWNER", "ADMIN", "MODERATOR", "USER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  const storage = getRumixR2Storage();
  if (!storage) return NextResponse.json({ error: "Audio non configurato." }, { status: 503 });
  const params = new URL(request.url).searchParams;
  const verseId = params.get("verseId");
  const songId = params.get("songId");
  let resolvedSongId = songId;
  if (verseId) {
    const { data: verse } = await supabase.from("drag_race_rumix_verses").select("song_id").eq("id", verseId).is("deleted_at", null).maybeSingle();
    if (!verse) return NextResponse.json({ error: "Verso non disponibile." }, { status: 404 });
    resolvedSongId = verse.song_id;
  }
  if (!resolvedSongId) return NextResponse.json({ error: "Canzone non specificata." }, { status: 400 });
  const { data: song } = await supabase.from("drag_race_rumix_songs").select("audio_object_key,audio_status").eq("id", resolvedSongId).is("deleted_at", null).maybeSingle();
  if (!song || song.audio_status !== "AVAILABLE" || !song.audio_object_key) return NextResponse.json({ error: "Audio non disponibile." }, { status: 404 });
  const signedUrl = await createRumixReadUrl(storage, song.audio_object_key);
  return NextResponse.redirect(signedUrl, 302);
}
