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
      <header className="rumix-¶»§q«^