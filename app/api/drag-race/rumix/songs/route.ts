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
  if (seasonError || !season || season.franc¶»§q«^