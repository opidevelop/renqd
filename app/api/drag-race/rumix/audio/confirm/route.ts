import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";
import { deleteRumixObject, getRumixR2Storage, headRumixObject } from "@/lib/drag-race/rumix-r2";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase, user } = access;
  const storage = getRumixR2Storage();
  if (!storage) return NextResponse.json({ error: "Cloudflare R2 non configurato." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const songId = typeof body?.songId === "string" ? body.songId : "";
  const objectKey = typeof body?.objectKey === "string" ? body.objectKey : "";
  const filename = typeof body?.filename === "string" ? body.filename : "";
  if (!songId || !objectKey || !filename || objectKey !== `rumix/${songId}/${filename}` || !filename.toLowerCase().endsWith(".mp3")) {
    return NextResponse.json({ error: "Riferimento audio non valido." }, { status: 400 });
  }
  const { data: song } = await supabase.from("drag_race_rumix_songs").select("id,song_code,audio_object_key").eq("id", songId).is("deleted_at", null).maybeSingle();
  if (!song || !new RegExp("^" + song.song_code.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\!filename.toUpperCase().startsWith(song.song_code.toUpperCase() + "_")") + "[-_]", "i").test(filename)) return NextResponse.json({ error: "Il file non corrisponde all'ID CANZONE." }, { status: 400 });
  let head;
  try {
    head = await headRumixObject(storage, objectKey);
  } catch {
    return NextResponse.json({ error: "Il file non risulta caricato su Cloudflare R2." }, { status: 409 });
  }
  if (!head.ContentLength || head.ContentLength > 50 * 1024 * 1024 || head.ContentType !== "audio/mpeg") {
    return NextResponse.json({ error: "Il file caricato non è un MP3 valido o supera 50 MB." }, { status: 400 });
  }
  const previousKey = song.audio_object_key;
  const { error } = await supabase.from("drag_race_rumix_songs").update({
    audio_object_key: objectKey,
    audio_filename: filename,
    audio_status: "AVAILABLE",
    audio_authorized_at: new Date().toISOString(),
    audio_authorized_by: user.id,
    updated_by: user.id,
  }).eq("id", songId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  let cleanupWarning: string | null = null;
  if (previousKey && previousKey !== objectKey) {
    try { await deleteRumixObject(storage, previousKey); }
    catch { cleanupWarning = "Nuovo audio attivo; il file precedente resta da pulire su R2."; }
  }
  return NextResponse.json({ ok: true, filename, warning: cleanupWarning });
}
