import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RumixHub } from "@/components/drag-race/rumix-hub";
import "./rumix.css";

export const dynamic = "force-dynamic";

export default async function RumixPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  if (!profile || profile.status !== "APPROVED") redirect("/login");
  const isOwner = profile.role === "OWNER";
  const isStaff = isOwner || profile.role === "ADMIN";
  return <RumixHub isOwner={isOwner} isStaff={isStaff}/>;
}
