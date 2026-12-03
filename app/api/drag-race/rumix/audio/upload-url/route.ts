import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";
import { createRumixUploadUrl, getRumixR2Storage } from "@/lib/drag-race/rumix-r2";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  const storage = getRumixR2Storage();
  if (!storage) return NextResponse.json({ error: "Cloudflare R2 non Ã¨ ancora configurato negli environment variables Production." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const filename = typeof body?.filename === "string" ? body.filename.trim() : "";
  const size = Number(body?.size);
  const authorized = body?.authorized === true;
  const expectedSongCode = typeof body?.songCode === "string" ? body.songCode.trim().toUpperCase() : "";
  if (!expectedSongCode || !filename.toLowerCase().endsWith(".mp3") || !filename.toUpperCase().startsWith(expectedSongCode + "_") || filename.length <= expectedSongCode.length + 5 || !Number.isFinite(size) || size <= 0 || size > 50 * 1024 * 1024 || !authorized) {
    return NextResponse.json({ error: "Il file deve essere MP3, massimo 50 MB, nominato IDCANZONE_Nomecanzone.mp3 (con l'ID selezionato) e accompagnato dalla conferma di autorizzazione." }, { status: 400 });
  }
  const songCode = expectedSongCode;
  const stem = filename.slice(expectedSongCode.length + 1, -4);¶»§q«^