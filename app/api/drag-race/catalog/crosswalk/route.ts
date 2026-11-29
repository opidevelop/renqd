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
    reviewId?: string; resolution?: "MATCH" | "NO_MATCH"; catalogEntityId?: string;
  } | null;
  if (!body?.reviewId || !body.resolution || !["MATCH", "NO_MATCH"].includes(body.resolution)) {
    return NextResponse.json({ error: "Revisione e decisione sono obbligatorie." }, { status: 400 });
  }
  if (body.resolution === "MATCH" && !body.catalogEntityId) {
    return NextResponse.json({ error: "Seleziona la Queen del nuovo catalogo." }, { status: 400 });
  }
  const { data, error } = await context.supabase.rpc("drag_race_resolve_legacy_crosswalk", {
    p_crosswalk_id: body.reviewId,
    p_resolution: body.resolution,
    p_catalog_entity_id: body.catalogEntityId ?? null,
  });
  if (error) return NextResponse.json({ error: error.message || "Decisione non salvata." }, { status: 409 });
  return NextResponse.json({ ok: true, result: data });
}
