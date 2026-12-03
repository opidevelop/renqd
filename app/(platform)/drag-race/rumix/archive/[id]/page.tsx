import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { RumixLyricsDisclosure } from "@/components/rumix-lyrics-disclosure";
import { MusicPreviewButton } from "@/components/music-preview-button";

export const dynamic = "force-dynamic";

type ArchiveItem = { id: string; title: string; description?: string | null; rank_position?: number | null; score?: number | null; previewUrl?: string | null };

export default async function RumixArchiveDetailPage({ params }: { params: Promise<{id:string}> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("status").eq("id", user.id).maybeSingle();
  if (!profile || profile.status !== "APPROVED") redirect("/login");
  const { data: archive } = await supabase.from("drag_race_rumix_archives")
    .select("id,kind,archive_year,title,mode,snapshot,created_at")
    .eq("id", id).eq("is_visible", true).maybeSingle();
  if (!archive) notFound();
  const items = (Array.isArray(archive.snapshot) ? archive.snapshot : []) as ArchiveItem[];
  return (
    <main className="drag-race-page rumix-page">
      <Link className="drag-back" href="/drag-race/rumix/archive"><ArrowLeft size={16}/> Archivio Rumix</Link>
      <header className="rumix-archive-heading"><span>{archive.kind === "VOTY" ? "VERSE OF THE YEAR · "+archive.archive_year : "RUMIXES · ARCHIVE"}</span><h1>{archive.title}</h1><p>Pubblicato su Renqd · Modalità {archive.mode}</p></header>
      <section className="rumix-archive-results">{items.map((item,index)=><article className="rumix-archive-result" key={item.id}><strong className="rumix-archive-position">{String(item.rank_position ?? index+1).padStart(2,"0")}</strong><div><h3>{item.title}</h3>{archive.kind==="VOTY"&&item.description&&<RumixLyricsDisclosure lyrics={item.description}/>}</div>{item.previewUrl&&<MusicPreviewButton src={item.previewUrl} title={item.title}/>}</article>)}</section>
    </main>
  );
}
