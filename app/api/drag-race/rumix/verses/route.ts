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
  if (songError || !song) return NextResponse.json({ error: ¶»§q«^