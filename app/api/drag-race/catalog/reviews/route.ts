import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function staffContext() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Autenticazione richiesta." }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  if (profile?.status !== "APPROVED" || !["OWNER", "ADMIN"].includes(String(profile.role))) {
    return { response: NextResponse.json({ error: "Accesso riservato a OWNER e ADMIN approvati." }, { status: 403 }) };
  }
  return { supabase, user, role: String(profile.role) };
}

export async function GET() {
  const context = await staffContext();
  if ("response" in context) return context.response;
  const { supabase } = context;
  const { data: run, error: runError } = await supabase.from("drag_race_catalog_sync_runs")
    .select("id,file_name,source_version,status,franchise_count,season_count,queen_count,participation_count,duplicate_count,error_count,error_details,created_at,completed_at")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (runError) return NextResponse.json({ error: runError.message }, { status: 500 });
  if (!run) return NextResponse.json({ run: null, reviews: [], rowCounts: [] });

  const [{ data: reviews, error: reviewError }, { data: rows, error: rowsError }] = await Promise.all([
    supabase.from("drag_race_catalog_duplicate_reviews")
      .select("id,entity_type,candidate_key,records,status,resolution,resolved_at")
      .eq("sync_run_id", run.id).eq("status","OPEN").order("entity_type").order("candidate_key").limit(500),
    supabase.from("drag_race_catalog_import_rows")
      .select("sheet_name,status").eq("sync_run_id", run.id).limit(5000),
  ]);
  if (reviewError || rowsError) return NextResponse.json({ error: reviewError?.message ?? rowsError?.message }, { status: 500 });
  const rowCounts = ["Catalogo", "Poster", "Franchise"].map((sheet_name) => ({
    sheet_name,
    total: (rows ?? []).filter((row) => row.sheet_name === sheet_name).length,
    invalid: (rows ?? []).filter((row) => row.sheet_name === sheet_name && row.status === "INVALID").length,
  }));
  return NextResponse.json({ run, reviews: reviews ?? [], rowCounts });
}

export async function PATCH(request: Request) {
  const context = await staffContext();
  if ("response" in context) return context.response;
  if (context.role !== "OWNER") return NextResponse.json({ error: "Solo OWNER può risolvere le revisioni d'identità e del catalogo." }, { status: 403 });
  const body = await request.json().catch(() => null) as { reviewId?: string; resolution?: string } | null;
  if (!body?.reviewId || !body.resolution) return NextResponse.json({ error: "Revisione e decisione sono obbligatorie." }, { status: 400 });

  const { data: review, error: lookupError } = await context.supabase.from("drag_race_catalog_duplicate_reviews")
    .select("id,entity_type,status").eq("id", body.reviewId).maybeSingle();
  if (lookupError || !review) return NextResponse.json({ error: lookupError?.message ?? "Revisione non trovata." }, { status: 404 });
  if (review.status !== "OPEN") return NextResponse.json({ error: "La revisione è già stata risolta." }, { status: 409 });

  const allowed: Record<string, string[]> = {
    QUEEN: ["SAME_IDENTITY", "SEPARATE_IDENTITIES"],
    FRANCHISE: ["USE_CATALOG_NAMES", "KEEP_DISTINCT"],
    SEASON: ["SKIP_POSTER", "POSTER_PENDING"],
    PARTICIPATION: ["KEEP", "SKIP"],
  };
  if (!allowed[review.entity_type]?.includes(body.resolution)) return NextResponse.json({ error: "Decisione non valida per questo tipo di revisione." }, { status: 400 });

  const { error } = await context.supabase.from("drag_race_catalog_duplicate_reviews").update({
    status: "RESOLVED",
    resolution: body.resolution,
    resolved_by: context.user.id,
    resolved_at: new Date().toISOString(),
  }).eq("id", review.id).eq("status", "OPEN");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, reviewId: review.id, resolution: body.resolution });
}
