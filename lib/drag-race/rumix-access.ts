import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAccountAccess } from "@/lib/supabase/authorization";

export async function getRumixAccess(allowedRoles: string[] = ["OWNER", "ADMIN"]) {
  const supabase = await createClient();
  const { user, status } = await getAccountAccess(supabase);
  if (!user) return { response: NextResponse.json({ error: "Sessione scaduta. Accedi di nuovo." }, { status: 401 }) } as const;
  if (status !== "APPROVED") return { response: NextResponse.json({ error: "Account non abilitato." }, { status: 403 }) } as const;
  const { data: profile, error } = await supabase.from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  if (error || !profile || profile.status !== "APPROVED") {
    return { response: NextResponse.json({ error: "Profilo non autorizzato." }, { status: 403 }) } as const;
  }
  const role = String(profile.role);
  if (!allowedRoles.includes(role)) {
    return { response: NextResponse.json({ error: "Non hai i permessi per questa operazione." }, { status: 403 }) } as const;
  }
  return { supabase, user, role } as const;
}
