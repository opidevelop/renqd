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
  const visibility = body?.visibility === "live" ? "LIVE" : "REVEAL";
  const year = Number(body?.year);
  const rawIds: unknown[] = Array.isArray(body?.selectedIds) ? body.selectedIds : [];
  const ids: string[] = Array.from(new Set(rawIds.filter((value): value is string => typeof value === "string" && value.length > 0)));
  const modeMap: Record<string, string> = { renq: "RENQ", battle: "BATTLE_RENQ", speed: "SPEED_RENQ", grade: "GRADE" };
  if (!["VERSES", "VOTY", "RUMIXES"].includes(String(kind)) || !modeMap[String(mode)] || !title || ids.length === 0) {
    return NextResponse.json({ error: "Seleziona gli elementi e completa le impostazioni del Renq." }, { status: 400 });
  }
  if (kind === "VOTY" && (!Number.isInteger(year) || year < 1900 || year > 2100)) {
    return NextResponse.json({ error: "Anno VOTY non valido." }, { status: 400 });
  }

  let items: Array<{ id: string; title: string; subtitle: string; imageUrl: string | null; previewUrl: string }> = [];
  try {
    if (kind === "RUMIXES") {
      const songs = await readInChunks<SongRow>(ids, (chunk) => supabase.from("drag_race_rumix_songs")
        .select("id,song_code,title,version_label,year,franchise_id,season_id,audio_status")
        .in("id", chunk).is("deleted_at", null).then((result) => ({ data: result.data, error: result.error })));
      if (songs.length !== ids.length || songs.some((song) => song.audio_status !== "AVAILABLE")) {
        return NextResponse.json({ error: "Una o più canzoni selezionate non hanno un audio disponibile." }, { status: 400 });
      }
      const franchiseIds = Array.from(new Set(songs.map((song) => song.franchise_id)));
      const seasonIds = Array.from(new Set(songs.map((song) => song.season_id)));
      const [franchises, seasons] = await Promise.all([
        readInChunks<FranchiseRow>(franchiseIds, (chunk) => supabase.from("drag_race_catalog_franchises").select("id,name").in("id", chunk).then((result) => ({ data: result.data, error: result.error }))),
        readInChunks<SeasonRow>(seasonIds, (chunk) => supabase.from("drag_race_catalog_seasons").select("id,name,franchise_id").in("id", chunk).then((result) => ({ data: result.data, error: result.error }))),
      ]);
      const franchiseMap = new Map(franchises.map((item) => [item.id, item.name]));
      const seasonMap = new Map(seasons.map((item) => [item.id, item.name]));
      items = songs.map((song) => ({
        id: song.id,
        title: song.title + (song.version_label ? " · " + song.version_label : ""),
        subtitle: (franchiseMap.get(song.franchise_id) ?? "") + " · " + (seasonMap.get(song.season_id) ?? ""),
        imageUrl: null,
        previewUrl: "/api/drag-race/rumix/audio?songId=" + song.id,
      }));
    } else {
      const verses = await readInChunks<VerseRow>(ids, (chunk) => supabase.from("drag_race_rumix_verses")
        .select("id,song_id,queen_id,start_seconds,end_seconds,lyrics")
        .in("id", chunk).is("deleted_at", null).then((result) => ({ data: result.data, error: result.error })));
      if (verses.length !== ids.length) return NextResponse.json({ error: "Uno o più versi selezionati non sono più disponibili." }, { status: 400 });
      const songIds = Array.from(new Set(verses.map((verse) => verse.song_id)));
      const queenIds = Array.from(new Set(verses.map((verse) => verse.queen_id)));
      const [songs, queens] = await Promise.all([
        readInChunks<SongRow>(songIds, (chunk) => supabase.from("drag_race_rumix_songs")
          .select("id,song_code,title,version_label,year,franchise_id,season_id,audio_status")
          .in("id", chunk).is("deleted_at", null).then((result) => ({ data: result.data, error: result.error }))),
        readInChunks<QueenRow>(queenIds, (chunk) => supabase.from("drag_race_catalog_queens")
          .select("id,name,image_url").in("id", chunk).then((result) => ({ data: result.data, error: result.error }))),
      ]);
      if (songs.length !== songIds.length || songs.some((song) => song.audio_status !== "AVAILABLE")) {
        return NextResponse.json({ error: "Una o più canzoni associate ai versi non hanno un audio disponibile." }, { status: 400 });
      }
      const songMap = new Map(songs.map((song) => [song.id, song]));
      const queenMap = new Map(queens.map((queen) => [queen.id, queen]));
      if (kind === "VOTY" && songs.some((song) => Number(song.year) !== year)) {
        return NextResponse.json({ error: "I versi selezionati non appartengono tutti all'anno VOTY scelto." }, { status: 400 });
      }
      items = verses.map((verse) => {
        const song = songMap.get(verse.song_id)!;
        const queen = queenMap.get(verse.queen_id);
        return {
          id: verse.id,
          title: (queen?.name ?? "Queen") + " — " + song.title,
          subtitle: verse.lyrics,
          imageUrl: queen?.image_url ?? null,
          previewUrl: "/api/drag-race/rumix/audio?songId=" + song.id + "&start=" + verse.start_seconds + "&end=" + verse.end_seconds,
        };
      });
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Impossibile preparare gli elementi selezionati." }, { status: 500 });
  }

  const contentType = kind === "RUMIXES" ? "Rumixes" : kind === "VOTY" ? "VOTY" : "Verses";
  const slugBase = title.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "rumix";
  const publicSlug = slugBase + "-" + crypto.randomUUID().replace(/-/g, "").slice(0, 6);
  const settings = {
    category: "drag-race",
    contentType,
    sportDiscipline: null,
    coverImageUrl: null,
    coverImagePath: null,
    defaultCoverImageUrl: null,
    coverTitle: title,
    access: "public",
    collaborators: 1,
    durationSeconds: mode === "speed" ? 60 : null,
    battleDepth: "standard",
    ...(mode === "grade" ? { gradeConfig: { criterion: "score", labels: [{ name: "Win", min: 9.5, max: 10, color: "#e58a32" }, { name: "High", min: 8, max: 9.4, color: "#8c72cf" }, { name: "Safe", min: 6, max: 7.9, color: "#4c9b82" }, { name: "Low", min: 0, max: 5.9, color: "#9b9690" }] } } : {}),
    rumix: { kind, ...(kind === "VOTY" ? { year } : {}), createdFrom: "drag-race-rumix" },
  };
  const payload = {
    public_slug: publicSlug,
    title,
    mode: modeMap[mode],
    participation_mode: "SOLO",
    visibility,
    allow_ties: true,
    category: "CUSTOM",
    contentType,
    settings,
    items: items.map((item) => ({
      title: item.title,
      subtitle: item.subtitle,
      imageUrl: item.imageUrl,
      previewUrl: item.previewUrl,
      source: "manual",
      provider: "RENQD_RUMIX",
      externalId: item.id,
    })),
  };
  const { data: created, error } = await supabase.rpc("renqd_create_ranking_with_items", { p_payload: payload });
  if (error || !created) return NextResponse.json({ error: error?.message ?? "Impossibile creare il Renq." }, { status: 500 });
  return NextResponse.json({ id: created.id, slug: created.slug, itemCount: items.length });
}
