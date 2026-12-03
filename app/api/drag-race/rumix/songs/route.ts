import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";

export async function POST(request: Request) {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase, user } = access;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Dati canzone non validi." }, { status: 400 });

  const songCode = typeof body.songCode === "string" ? body.songCode.trim().toUpperCase() : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const versionLabel = typeof body.versionLabel === "string" ? body.versionLabel.trim() : "Versione 1";
  const franchiseId = typeof body.franchiseId === "string" ? body.franchiseId : "";
  const seasonId = typeof body.seasonId === "string" ? body.seasonId : "";
  const year = Number(body.year);
  if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(songCode) || !title || title.length > 160 || !versionLabel || versionLabel.length > 80 || !franchiseId || !seasonId || !Number.isInteger(year) || year < 1900 || year > 2100) {
    return NextResponse.json({ error: "Controlla ID CANZONE, titolo, versione, franchise, stagione e anno." }, { status: 400 });
  }

  const { data: season, error: seasonError } = await supabase.from("drag_race_catalog_seasons")
    .select("id,franchise_id,year").eq("id", seasonId).maybeSingle();
  if (seasonError || !season || season.franchise_id !== franchiseId) return NextResponse.json({ error: "La stagione non appartiene al franchise selezionato." }, { status: 400 });
  if (season.year && Number(season.year) !== year) return NextResponse.json({ error: "L'anno deve corrispondere all'anno di inizio della stagione nel catalogo." }, { status: 400 });

  const { data: existing } = await supabase.from("drag_race_rumix_songs").select("id").eq("song_code", songCode).maybeSingle();
  if (existing) return NextResponse.json({ error: "ID CANZONE già utilizzato. Ogni versione deve avere un identificativo univoco." }, { status: 409 });

  const { data: song, error } = await supabase.from("drag_race_rumix_songs").insert({
    song_code: songCode,
    title,
    version_label: versionLabel,
    franchise_id: franchiseId,
    season_id: seasonId,
    year,
    audio_status: "DISABLED",
    created_by: user.id,
    updated_by: user.id,
  }).select("id,song_code,title,version_label,franchise_id,season_id,year,audio_status").single();
  if (error || !song) return NextResponse.json({ error: error?.message ?? "Impossibile creare la canzone." }, { status: 500 });
  return NextResponse.json({ ok: true, song }, { status: 201 });
}
