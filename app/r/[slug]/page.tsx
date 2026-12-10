import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfileMediaUrl } from "@/lib/supabase/profile-media";
import { ArrowLeft, Trophy } from "lucide-react";
import ReportRenqMenu from "@/components/report-renq-menu";
import { PokemonFavouritePublicView } from "@/components/pokemon/ultimate-favourite";
import { PokemonNameEmAllPublicResultView } from "@/components/pokemon/name-em-all";
import { PublicRenqComments } from "@/components/public-renq-comments";
import { FavouriteMatrix } from "@/lib/pokemon/catalog";
import "./report-renq.css";

export const dynamic = "force-dynamic";

type PublicComment={id:string;body:string;created_at:string;author_id:string;author_name:string;username:string;avatar_url:string|null};

export default async function PublicRenqPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) notFound();
  const { data: actor } = await supabase.from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  const isStaff = actor?.status === "APPROVED" && ["OWNER","ADMIN","MODERATOR"].includes(actor.role);
  let { data: ranking } = await supabase.from("rankings").select("id,user_id,public_slug,title,mode,settings,visibility,status,hidden_at,deleted_at").eq("public_slug", slug).maybeSingle();
  if (!ranking && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(slug)) {
    const result = await supabase.from("rankings").select("id,user_id,public_slug,title,mode,settings,visibility,status,hidden_at,deleted_at").eq("id", slug).maybeSingle();
    ranking = result.data;
  }
  if (!ranking || ranking.status !== "COMPLETED") notFound();
  const visibilityAllowsPublic = ranking.mode === "POKEMON_NAME_EM_ALL" ? ranking.visibility === "LIVE" : ["LIVE", "REVEAL"].includes(ranking.visibility);
  const isOwner = ranking.user_id === user...[truncated]