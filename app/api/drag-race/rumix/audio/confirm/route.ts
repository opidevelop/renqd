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
  if (!song || !filename.toUpperCase().startsWith(song.song_code.toUpperCase() + "_")) return NextResponse.json({ error: "Il file non corrisponde all'ID CANZONE." }, { status: 400 });
  let head;
  try {
    head = await headRumixObject(storage, objectKey)¶»§q«^