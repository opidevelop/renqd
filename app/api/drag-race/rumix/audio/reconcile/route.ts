import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";
import { getRumixR2Storage, listRumixObjects, headRumixObject } from "@/lib/drag-race/rumix-r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// OWNER-only reconciliation: existing R2 objects are linked to catalog songs by
// the exact filename prefix SONG_CODE-; no objects are uploaded, renamed or deleted.
export async function POST() {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase, user } = access;
  const storage = getRumixR2Storage();
  if (!storage) return NextResponse.json({ error: "Cloudflare R2 non configurato." }, { status: 503 });

  try {
    const [{ data: songs, error: songsError }, objects] = await Promise.all([
      supabase.from("drag_race_rumix_songs")
        .select("id,song_code,title,audio_object_key,audio_status")
        .is("deleted_at", null),
      listRumixObjects(storage),
    ]);
    if (songsError) throw new Error(songsError.message);

    const normalizeSongCode = (value: string) => {
      const trimmed = value.trim().toUpperCase();
      return /^\d+$/.test(trimmed) ? String(Number(trimmed)) : trimmed;
    };
    const filesByCode = new Map<string, typeof objects>();
    for (const object of objects) {
      const filename = object.key.split("/").pop() ?? "";
      // Accept both 3-Title.mp3 and zero-padded forms such as 003 - Title.mp3.
      const match = filename.match(/^([A-Z0-9][A-Z0-9_-]{0,39})\s*-\s*(.+)\.mp3$/i);
      if (!match || object.size <= 0) continue;
      const code = normalizeSongCode(match[1]);
      filesByCode.set(code, [...(filesByCode.get(code) ?? []), object]);
    }

    let linked = 0;
    let alreadyLinked = 0;
    const ambiguous: Array<{ songCode: string; files: string[] }> = [];
    const missing: string[] = [];
    const invalid: Array<{ songCode: string; filename: string; reason: string }> = [];

    for (const song of songs ?? []) {
      const matches = filesByCode.get(normalizeSongCode(song.song_code)) ?? [];
      if (matches.length === 0) { missing.push(song.song_code); continue; }
      if (matches.length > 1) {
        ambiguous.push({ songCode: song.song_code, files: matches.map((item) => item.key) });
        continue;
      }
      const object = matches[0];
      if (song.audio_object_key === object.key && song.audio_status === "AVAILABLE") {
        alreadyLinked++;
        continue;
      }
      let metadata;
      try { metadata = await headRumixObject(storage, object.key); }
      catch {
        invalid.push({ songCode: song.song_code, filename: object.key, reason: "File non verificabile su R2" });
        continue;
      }
      if (metadata.ContentType && metadata.ContentType !== "audio/mpeg" && metadata.ContentType !== "application/octet-stream") {
        invalid.push({ songCode: song.song_code, filename: object.key, reason: "Content-Type non MP3: " + metadata.ContentType });
        continue;
      }
      if (!metadata.ContentLength || metadata.ContentLength > 50 * 1024 * 1024) {
        invalid.push({ songCode: song.song_code, filename: object.key, reason: "Dimensione non valida o superiore a 50 MB" });
        continue;
      }
      const { error } = await supabase.from("drag_race_rumix_songs").update({
        audio_object_key: object.key,
        audio_filename: object.key.split("/").pop(),
        audio_status: "AVAILABLE",
        audio_authorized_at: new Date().toISOString(),
        audio_authorized_by: user.id,
        updated_by: user.id,
      }).eq("id", song.id);
      if (error) throw new Error("Errore associando " + song.song_code + ": " + error.message);
      linked++;
    }

    return NextResponse.json({
      ok: true, scannedObjects: objects.length, catalogSongs: songs?.length ?? 0,
      linked, alreadyLinked, missing, ambiguous, invalid,
      message: "Riconciliazione completata. Nessun file R2 è stato modificato.",
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Riconciliazione R2 non riuscita." }, { status: 500 });
  }
}
