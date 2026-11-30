import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Autenticazione richiesta." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role,status").eq("id",user.id).maybeSingle();
  if (profile?.status !== "APPROVED" || profile.role !== "OWNER") {
    return NextResponse.json({ error: "Il download del workbook è riservato a OWNER approvato." }, { status: 403 });
  }

  const { data: workbooks, error } = await supabase.from("drag_race_catalog_workbooks")
    .select("file_name,storage_path,sync_run_id,created_at")
    .order("created_at",{ascending:false}).limit(20);
  if (error) return NextResponse.json({ error: "Impossibile leggere l'archivio Excel: "+error.message },{status:500});

  let official: {file_name:string;storage_path:string;created_at:string}|null = null;
  for (const workbook of workbooks ?? []) {
    if (!workbook.sync_run_id) continue;
    const { data: run } = await supabase.from("drag_race_catalog_sync_runs").select("status")
      .eq("id",workbook.sync_run_id).maybeSingle();
    if (run?.status === "SUCCEEDED" || run?.status === "NEEDS_REVIEW") { official = workbook; break; }
  }
  if (!official) return NextResponse.json({ error: "Non è disponibile un workbook ufficiale o in revisione." },{status:404});

  const { data: file, error: downloadError } = await supabase.storage.from("drag-race-archives").download(official.storage_path);
  if (downloadError || !file) return NextResponse.json({ error: "Download Excel non riuscito: "+(downloadError?.message??"file non disponibile") },{status:502});
  const bytes = Buffer.from(await file.arrayBuffer());
  const safeName = official.file_name.replace(/[\\r\\n"]/g,"_") || "renqd_dragrace.xlsx";
  return new Response(bytes,{
    status:200,
    headers:{
      "Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Length":String(bytes.byteLength),
      "Content-Disposition":`attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
      "Cache-Control":"private, no-store",
    },
  });
}
