import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SeasonRow = { id: string; name: string; season_number: number; year: number | null; franchise_id: string; poster_url: string | null };
type FranchiseRow = { id: string; name: string };
type QueenRow = { id: string; name: string; image_url: string | null };
type ParticipationRow = { id: string; queen_id: string; season_id: string; image_url: string | null };
type CastInput = { queenId: string; seasonId: string | null; manual: boolean };

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const modeMap: Record<string, string> = { renq: "RENQ", battle: "BATTLE_RENQ", speed: "SPEED_RENQ", grade: "GRADE" };

async function readAll<T>(load: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await load(offset, offset + pageSize - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}

function safeImage(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.toString() : fallback;
  } catch {
    return fallback;
  }
}

export async function POST(request: Request) {
  const access = await getRumixAccess(["OWNER", "ADMIN", "MODERATOR", "USER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  const body = await request.json().catch(() => null);
  const mode = typeof body?.mode === "string" ? body.mode : "";
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 80) : "";
  const rawSeasonIds: unknown[] = Array.isArray(body?.seasonIds) ? body.seasonIds : [];
  const seasonIds = [...new Set(rawSeasonIds.filter((value): value is string => typeof value === "string" && uuidPattern.test(value)))];
  const rawCast: unknown[] = Array.isArray(body?.cast) ? body.cast : [];
  if (!modeMap[mode] || !title || !seasonIds.length || seasonIds.length > 200 || !rawCast.length || rawCast.length > 3000) {
    return NextResponse.json({ error: "Seleziona almeno una stagione, una Queen e una modalità valida." }, { status: 400 });
  }
  if (seasonIds.length !== rawSeasonIds.length) return NextResponse.json({ error: "La selezione delle stagioni contiene duplicati o valori non validi." }, { status: 400 });

  const cast: CastInput[] = [];
  for (const raw of rawCast) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return NextResponse.json({ error: "Una partecipazione del cast non è valida." }, { status: 400 });
    const item = raw as Record<string, unknown>;
    if (typeof item.queenId !== "string" || !uuidPattern.test(item.queenId)) {
      return NextResponse.json({ error: "Una Queen del cast non è valida." }, { status: 400 });
    }
    const manual = item.manual === true;
    if (manual) {
      if (item.seasonId !== null && item.seasonId !== undefined) return NextResponse.json({ error: "Una Queen aggiunta manualmente non può avere una stagione assegnata." }, { status: 400 });
      cast.push({ queenId: item.queenId, seasonId: null, manual: true });
    } else {
      if (typeof item.seasonId !== "string" || !seasonIds.includes(item.seasonId)) return NextResponse.json({ error: "Una Queen non appartiene alle stagioni selezionate." }, { status: 400 });
      cast.push({ queenId: item.queenId, seasonId: item.seasonId, manual: false });
    }
  }
  const castKeys = cast.map((item) => item.manual ? "manual:" + item.queenId : item.queenId + ":" + item.seasonId);
  if (new Set(castKeys).size !== castKeys.length) return NextResponse.json({ error: "Il cast contiene partecipazioni duplicate." }, { status: 400 });

  try {
    const [seasonResult, franchiseResult, queenResult, participations] = await Promise.all([
      supabase.from("drag_race_catalog_seasons").select("id,name,season_number,year,franchise_id,poster_url").in("id", seasonIds),
      supabase.from("drag_race_catalog_franchises").select("id,name"),
      supabase.from("drag_race_catalog_queens").select("id,name,image_url").in("id", [...new Set(cast.map((item) => item.queenId))]),
      readAll<ParticipationRow>((from, to) => supabase.from("drag_race_catalog_participations")
        .select("id,queen_id,season_id,image_url").in("season_id", seasonIds).order("id", { ascending: true }).range(from, to)),
    ]);
    if (seasonResult.error || franchiseResult.error || queenResult.error) {
      throw new Error(seasonResult.error?.message ?? franchiseResult.error?.message ?? queenResult.error?.message ?? "Catalogo non disponibile.");
    }
    const seasons = (seasonResult.data ?? []) as SeasonRow[];
    if (seasons.length !== seasonIds.length) return NextResponse.json({ error: "Una o più stagioni selezionate non sono più disponibili." }, { status: 400 });
    const franchiseIds = [...new Set(seasons.map((item) => item.franchise_id))];
    const franchiseRows = (franchiseResult.data ?? []) as FranchiseRow[];
    const franchiseMap = new Map(franchiseRows.filter((item) => franchiseIds.includes(item.id)).map((item) => [item.id, item.name]));
    const seasonMap = new Map(seasons.map((item) => [item.id, item]));
    const queenMap = new Map(((queenResult.data ?? []) as QueenRow[]).map((item) => [item.id, item]));
    const participationMap = new Map(participations.map((item) => [item.queen_id + ":" + item.season_id, item]));
    for (const item of cast) {
      if (!queenMap.has(item.queenId) || (!item.manual && !participationMap.has(item.queenId + ":" + item.seasonId))) {
        return NextResponse.json({ error: "Il cast contiene una Queen o una partecipazione non presente nell'archivio ufficiale." }, { status: 400 });
      }
    }

    const seasonLabels = seasonIds.map((id) => {
      const season = seasonMap.get(id)!;
      return (franchiseMap.get(season.franchise_id) ?? "Drag Race") + " · " + season.name.split("·").map((part) => part.trim()).filter(Boolean).pop();
    });
    const items = cast.map((entry) => {
      const queen = queenMap.get(entry.queenId)!;
      const fallbackImage = "/api/drag-race/queen-image?id=" + encodeURIComponent(queen.id);
      if (entry.manual) {
        return {
          title: queen.name,
          subtitle: "Aggiunta manualmente",
          imageUrl: safeImage(queen.image_url, fallbackImage),
          previewUrl: null,
          source: "manual",
          provider: "RENQD_RATE_A_QUEEN",
          externalId: "manual:" + entry.queenId,
        };
      }
      const participation = participationMap.get(entry.queenId + ":" + entry.seasonId)!;
      const season = seasonMap.get(entry.seasonId!)!;
      const franchiseName = franchiseMap.get(season.franchise_id) ?? "Drag Race";
      const imageUrl = safeImage(participation.image_url ?? queen.image_url, fallbackImage);
      return {
        title: queen.name,
        subtitle: franchiseName + " · " + (season.name.split("·").map((part) => part.trim()).filter(Boolean).pop() ?? season.name),
        imageUrl,
        previewUrl: null,
        source: "manual",
        provider: "RENQD_RATE_A_QUEEN",
        externalId: entry.seasonId + ":" + entry.queenId,
      };
    });

    const mode = body.mode as keyof typeof modeMap;
    const requestedBattleDepth = body.battleDepth;
    if (mode === "battle" && requestedBattleDepth !== undefined && !["quick", "standard", "deep"].includes(String(requestedBattleDepth))) {
      return NextResponse.json({ error: "Profondità Battle Renq non valida." }, { status: 400 });
    }
    const battleDepth = mode === "battle" ? String(requestedBattleDepth ?? "standard") : "standard";
    const visibility = body.visibility === "reveal" ? "REVEAL" : "LIVE";
    const participation = body.participation === "collaborative" || body.participation === "competitive" ? body.participation : "solo";
    const collaborators = Number(body.collaborators ?? 2);
    const sessionDurationMinutes = Number(body.sessionDurationMinutes ?? 60);
    const isMultiplayer = participation !== "solo";
    if (isMultiplayer && (!Number.isInteger(collaborators) || collaborators < 2 || collaborators > 8 || !Number.isInteger(sessionDurationMinutes) || sessionDurationMinutes < 1 || sessionDurationMinutes > 1440)) {
      return NextResponse.json({ error: "Impostazioni multiplayer non valide." }, { status: 400 });
    }
    const accessLevel = isMultiplayer ? "private" : body.access === "private" ? "private" : "public";
    const coverUrl = new URL("/api/drag-race/rate-a-queen/cover", request.url);
    coverUrl.searchParams.set("seasonIds", seasonIds.join(","));
    const gradeConfig = {
      criterion: "score",
      labels: [
        { name: "Win", min: 9.5, max: 10, color: "#e58a32" },
        { name: "High", min: 8, max: 9.4, color: "#8c72cf" },
        { name: "Safe", min: 6, max: 7.9, color: "#4c9b82" },
        { name: "Low", min: 0, max: 5.9, color: "#9b9690" },
      ],
    };
    const settings = {
      category: "drag-race",
      contentType: "Rate-A-Queen",
      sportDiscipline: null,
      coverImageUrl: null,
      coverImagePath: null,
      defaultCoverImageUrl: coverUrl.toString(),
      coverTitle: title,
      access: accessLevel,
      collaborators: isMultiplayer ? collaborators : 1,
      durationSeconds: mode === "speed" ? 60 : null,
      battleDepth,
      ...(mode === "grade" ? { gradeConfig } : {}),
      rateAQueen: {
        createdFrom: "drag-race-rate-a-queen",
        mode,
        seasonIds,
        seasonLabels,
        participations: cast.map((item) => ({ queenId: item.queenId, seasonId: item.seasonId, manual: item.manual })),
      },
    };
    const slugBase = title.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "rate-a-queen";
    const payload = {
      public_slug: slugBase + "-" + crypto.randomUUID().replace(/-/g, "").slice(0, 6),
      title,
      mode: modeMap[mode],
      participation_mode: isMultiplayer ? "COLLAB" : "SOLO",
      visibility: isMultiplayer ? "REVEAL" : visibility,
      allow_ties: false,
      category: "CUSTOM",
      contentType: "Rate-A-Queen",
      settings,
      items,
    };
    const { data: created, error } = isMultiplayer
      ? await supabase.rpc("renqd_create_multiplayer_ranking", {
          p_payload: payload,
          p_session_mode: participation === "competitive" ? "COMPETITIVE" : "COLLABORATIVE",
          p_duration_minutes: sessionDurationMinutes,
          p_max_participants: collaborators,
        })
      : await supabase.rpc("renqd_create_ranking_with_items", { p_payload: payload });
    if (error || !created) return NextResponse.json({ error: error?.message ?? "Impossibile creare il Renq." }, { status: 500 });
    return NextResponse.json({ id: created.id, slug: created.slug, sessionId: created.sessionId ?? null, sessionMode: created.sessionMode ?? null, itemCount: items.length });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Impossibile creare il Renq." }, { status: 500 });
  }
}
