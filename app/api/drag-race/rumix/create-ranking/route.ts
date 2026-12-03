import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SongRow = { id: string; song_code: string; title: string; version_label: string; year: number; franchise_id: string; season_id: string; audio_status: string };
type VerseRow = { id: string; song_id: string; queen_id: string; start_seconds: number; end_seconds: number; lyrics: string };
type QueenRow = { id: string; name: string; image_url: string | null };
type FranchiseRow = { id: string; name: string };
type SeasonRow = { id: string; name: string; franchise_id: string };

async function readInChunks<T>(ids: string[], load: (chunk: string[]) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>) {
  const result: T[] = [];
  for (let offset = 0; offset < ids.length; offset += 500) {
    const { data, error } = await load(ids.slice(offset, offset + 500));
    if (error) throw new Error(error.message);
    result.push(...((data ?? []) as T[]));
  }
  return result;
}

export async function POST(request: Request) {
  const access = await getRumixAccess(["OWNER", "ADMIN", "MODERATOR", "USER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  const body = await request.json().catch(() => null);
  const kind = body?.kind;
  const mode = body?.mode;
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 80) : "";
  c¶»§q«^