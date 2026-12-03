import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";
import { normalizeCatalogName, readDragRaceWorkbook } from "@/lib/drag-race/xlsx-reader";
import { fetchAllRows } from "@/lib/drag-race/rumix-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function clean(value: unknown) { return String(value ?? "").trim(); }
function headerKey(value: unknown) { return normalizeCatalogName(clean(value)).replace(/[^a-z0-9]+/g, ""); }
function asNumber(value: unknown) {
  if (typeof value === "number") return value;
  const parsed = Number(String(value ?? "").trim().replace(",", "."));
  return Number.isFinite(parsed) ? parsed : NaN;
}
function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function POST(request: Request) {
  const access = await getRumixAccess(["OWNER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Seleziona un file Excel .xlsx." }, { status: 400 });
  if (!file.name.toLowerCase().endsWith(".xlsx") || file.size > 20 * 1024 * 1024) {
    return NextResponse.json({ error: "Il file deve essere XLSX e non superare 20 MB." }, { status: 400 });
  }

  let sheetRows: unknown[][];
  try {
    const s¶»§q«^