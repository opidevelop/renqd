import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Autenticazione richiesta." }, { status: 401 });

  const { data: profile } = await supabase.from("profiles")
    .select("role,status").eq("id", user.id).maybeSingle();
  if (profile?.status !== "APPROVED" || profile.role !== "OWNER") {
    return NextResponse.json({ error: "Solo OWNER approvato può applicare il catalogo." }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as { syncRunId?: string } | null;
  if (!body?.syncRunId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.syncRunId)) {
    return NextResponse.json({ error: "Identificativo importazione non valido." }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("drag_race_apply_catalog_import", {
    p_sync_run_id: body.syncRunId,
  });
  if (error) {
    return NextResponse.json({ error: error.message || "Applicazione del catalogo non riuscita." }, { status: 409 });
  }
  return NextResponse.json({ ok: true, result: data });
}
