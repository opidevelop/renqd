import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Disc3, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/drag-race/rumix-data";

export const dynamic = "force-dynamic";

export default async function RumixArchivePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("status").eq("id", user.id).maybeSingle();
  if (!profile || profile.status !== "APPROVED") redirect("/login");
  let archives;
  try {
    archives = await fetchAllRows((from,to)=>supabase.from("drag_race_rumix_archives")
      .select("id,kind,archive_year,title,mode,snapshot,created_at")
      .eq("is_visible", true)
      .order("archive_year", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }).range(from,to));
  } catch { redirect("/drag-race/rumix"); }
  const voty = (archives ?? []).filter((item) => item.kind === "VOTY");
  const rumixes = (archives ?? []).filter((item) => item.kind === "RUMIXES");
  const years = Array.from(new Set(voty.map((item) => item.archive_year).filter((value): value is number => typeof value === "number")));
  const count = (snapshot: unknown) => Array.isArray(snapshot) ? snapshot.length : 0;
  return (
    <main className="drag-race-page rumix-page">
      <Link className="dra¶»§q«^