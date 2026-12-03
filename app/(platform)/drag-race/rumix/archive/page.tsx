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
      <Link className="drag-back" href="/drag-race/rumix"><ArrowLeft size={16}/> Rumix</Link>
      <header className="rumix-archive-heading"><span>THE COLLECTION</span><h1>RUMIX <em>ARCHIVE.</em></h1><p>Le classifiche VOTY e i ranking Rumixes pubblicati su Renqd.</p></header>
      <section className="rumix-archive-section">
        <h2><Trophy size={18}/> Verse of the Year</h2>
        {years.length ? years.map((year) => <div className="rumix-archive-year" key={year}><h3>{year}</h3>{voty.filter((item)=>item.archive_year===year).map((archive)=><Link className="rumix-archive-card" href={"/drag-race/rumix/archive/"+archive.id} key={archive.id}><strong>{archive.title}</strong><span>{count(archive.snapshot)} versi · {archive.mode}</span></Link>)}</div>) : <p className="rumix-archive-empty">I primi VOTY appariranno qui dopo la pubblicazione.</p>}
      </section>
      <section className="rumix-archive-section">
        <h2><Disc3 size={18}/> Rumixes</h2>
        {rumixes.length ? rumixes.map((archive)=><Link className="rumix-archive-card" href={"/drag-race/rumix/archive/"+archive.id} key={archive.id}><strong>{archive.title}</strong><span>{count(archive.snapshot)} canzoni · {archive.mode}</span></Link>) : <p className="rumix-archive-empty">Le classifiche Rumixes pubblicate appariranno qui.</p>}
      </section>
    </main>
  );
}
