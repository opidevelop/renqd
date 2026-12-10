import Link from "next/link";
import { notFound } from "next/navigation";
import { requireApprovedUser } from "@/lib/supabase/authorization";
import { getProfileMediaUrl } from "@/lib/supabase/profile-media";
import { ArrowLeft, ArrowUpRight, Globe2, LockKeyhole, Trophy } from "lucide-react";
import { CollectionDetailManager } from "@/components/collection-detail-manager";

export const dynamic = "force-dynamic";

export default async function CollectionPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ edit?: string }> }) {
  const { slug } = await params;
  const { edit } = await searchParams;
  const { supabase, user } = await requireApprovedUser();
  const { data: collection } = await supabase.from("profile_collections").select("*").eq("slug", slug).maybeSingle();
  if (!collection) notFound();
  const isOwner = collection.owner_id === user?.id;
  const collectionBannerUrl = await getProfileMediaUrl(supabase, collection.banner_url);
  if (collection.visibility === "PRIVATE" && !isOwner) notFound();
  const { data: profile } = await supabase.from("public_profiles").select("username,display_name,is_private").eq("user_id", collection.owner_id).maybeSingle();
  if (!profile || (profile.is_private && !isOwner)) notFound();
  const { data: links } = await supabase.from("profile_collection_items").select("ranking_id,position").eq("collection_id", collection.id).order("position");
  const ids = (links ?? []).map(item => item.ranking_id);
  const { data: rankings } = ids.length ? await supabase.from("rankings").select("id,title,public_slug,mode,settings,status,visibility").in("id", ids).is("deleted_at",null) : { data: [] };
  const visibleRankings=(rankings??[]).filter(ranking=>{
    if(isOwner)return true;
    const settings=(ranking.settings as Record<string,unknown>|null)??{};
    return ranking.status==="COMPLETED"&&(ranking.mode==="POKEMON_NAME_EM_ALL"?ranking.visibility==="LIVE":["LIVE","REVEAL"].includes(ranking.visibility)...[truncated]