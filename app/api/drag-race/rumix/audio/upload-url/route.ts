import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";
import { createRumixUploadUrl, getRumixR2Storage } from "@/lib/drag-race/rumix-r2";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  const storage = getRumixR2Storage();
  if (!storage) return NextResponse.json({ error: "Cloudflare R2 non è ancora configurato negli environment variables Production." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const filename = typeof body?.filename === "string" ? body.filename.trim() : "";
  const size = Number(body?.size);
  const authorized = body?.authorized === true;
  const expectedSongCode = typeof body?.songCode === "string" ? body.songCode.trim().toUpperCase() : "";
  if (!expectedSongCode || !filename.toLowerCase().endsWith(".mp3") || !new RegExp("^" + expectedSongCode.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\!filename.toUpperCase().startsWith(expectedSongCode + "_")") + "[-_]", "i").test(filename) || filename.length <= expectedSongCode.length + 5 || !Number.isFinite(size) || size <= 0 || size > 50 * 1024 * 1024 || !authorized) {
    return NextResponse.json({ error: "Il file deve essere MP3, massimo 50 MB, nominato IDCANZONE_Nomecanzone.mp3 (con l'ID selezionato) e accompagnato dalla conferma di autorizzazione." }, { status: 400 });
  }
  const songCode = expectedSongCode;
  const stem = filename.slice(expectedSongCode.length + 1, -4);
  const { data: song } = await supabase.from("drag_race_rumix_songs").select("id,song_code").eq("song_code", songCode).is("deleted_at", null).maybeSingle();
  if (!song) return NextResponse.json({ error: "ID CANZONE non presente nel catalogo. Crea prima la canzone/versione." }, { status: 404 });
  const cleanStem = stem.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^\.+/, "").slice(0, 100);
  if (!cleanStem) return NextResponse.json({ error: "Nome file non valido." }, { status: 400 });
  const safeFilename = `${songCode}-${cleanStem}.mp3`;
  const objectKey = `rumix/${song.id}/${safeFilename}`;
  const uploadUrl = await createRumixUploadUrl(storage, objectKey, "audio/mpeg");
  return NextResponse.json({ uploadUrl, objectKey, filename: safeFilename, songId: song.id, expiresIn: 300 });
}
