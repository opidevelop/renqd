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
  const { data: rows, error } = await context.supabase.from("drag_race_catalog_legacy_crosswalk")
    .select("id,legacy_entity_type,legacy_id,legacy_label,candidate_catalog_ids,metadata,match_method")
    .eq("match_status", "NEEDS_REVIEW").order("legacy_label");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const ids = [...new Set((rows ?? []).flatMap((row) => row.candidate_catalog_ids ?? []))];
  const { data: candidates, error: candidateError } = ids.length
    ? await context.supabase.from("drag_race_catalog_queens").select("id,name,image_url").in("id", ids)
    : { data: [], error: null };
  if (candidateError) return NextResponse.json({ error: candidateError.message }, { status: 500 });
  const candidateMap = new Map((candidates ?? []).map((candidate) => [candidate.id, candidate]));
  return NextResponse.json({
    reviews: (rows ?? []).map((row) => ({
      ...row,
      candidates: (row.candidate_catalog_ids ?? []).map((id: string) => candidateMap.get(id)).filter(Boolean),
    })),
  });
}

export async function PATCH(request: Request) {
  const context = await staffContext();
  if ("response" in context) return context.response;
  if (context.role !== "OWNER") return NextResponse.json({ error: "Solo OWNER può risolvere il crosswalk legacy." }, { status: 403 });

  const body = await request.json().catch(() => null) as {
    legacyId?: string; resolution?: "MATCH" | "NO_MATCH"; catalogEntityId?: string;
  } | null;
  if (!body?.legacyId || !body.resolution || !["MATCH", "NO_MATCH"].includes(body.resolution)) {
    return NextResponse.json({ error: "Legacy ID e decisione sono obbligatori." }, { status: 400 });
  }
  if (body.resolution === "MATCH" && !body.catalogEntityId) {
    return NextResponse.json({ error: "Seleziona la Queen del nuovo catalogo." }, { status: 400 });
  }

  const { data: review, error: lookupError } = await context.supabase.from("drag_race_catalog_legacy_crosswalk")
    .select("id,legacy_entity_type,legacy_id,legacy_label,catalog_entity_id,match_status")
    .eq("legacy_entity_type", "QUEEN").eq("legacy_id", body.legacyId).maybeSingle();
  if (lookupError || !review) return NextResponse.json({ error: lookupError?.message ?? "Revisione non trovata." }, { status: 404 });
  if (review.match_status !== "NEEDS_REVIEW") return NextResponse.json({ error: "Questa corrispondenza è già stata risolta." }, { status: 409 });

  let newValue: Record<string, unknown>;
  if (body.resolution === "MATCH") {
    const { data: queen, error: queenError } = await context.supabase.from("drag_race_catalog_queens")
      .select("id,name").eq("id", body.catalogEntityId).maybeSingle();
    if (queenError || !queen) return NextResponse.json({ error: queenError?.message ?? "Queen del catalogo non trovata." }, { status: 404 });
    newValue = { catalog_entity_id: queen.id, catalog_name: queen.name, resolution: "OWNER_CONFIRMED_MATCH" };
  } else {
    newValue = { catalog_entity_id: null, resolution: "OWNER_CONFIRMED_NO_MATCH" };
  }

  const { error: updateError } = await context.supabase.from("drag_race_catalog_legacy_crosswalk").update({
    catalog_entity_id: body.resolution === "MATCH" ? body.catalogEntityId : null,
    match_status: body.resolution === "MATCH" ? "MATCHED" : "NO_MATCH",
    match_method: "OWNER_CONFIRMED",
    resolution: body.resolution === "MATCH" ? "OWNER_CONFIRMED_MATCH" : "OWNER_CONFIRMED_NO_MATCH",
    resolved_by: context.user.id,
    resolved_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", review.id).eq("match_status", "NEEDS_REVIEW");
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });

  const { error: auditError } = await context.supabase.from("drag_race_catalog_change_log").insert({
    entity_type: "LEGACY_CROSSWALK",
    entity_id: review.id,
    field_name: "catalog_entity_id",
    previous_value: { catalog_entity_id: review.catalog_entity_id },
    new_value: newValue,
    actor_id: context.user.id,
    reason: "Conferma OWNER del crosswalk tra identità legacy e catalogo normalizzato.",
  });
  if (auditError) return NextResponse.json({ error: "Decisione salvata ma audit non aggiornato: " + auditError.message }, { status: 500 });
  return NextResponse.json({ ok: true, legacyId: body.legacyId, resolution: body.resolution });
}
