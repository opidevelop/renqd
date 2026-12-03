import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfileMediaUrl } from "@/lib/supabase/profile-media";
import { RenqExperience } from "@/components/renq-experience";
import { GradeExperience } from "@/components/grade-experience";
import { SavedRenqDetail } from "@/components/saved-renq-detail";
import { highQualityImageUrl } from "@/lib/image-quality";

export const dynamic = "force-dynamic";

type MultiplayerDetails={session:{mode:"COLLABORATIVE"|"COMPETITIVE";status:string;deadlineAt:string|null;sharedState:Record<string,unknown>|null};participants:Array<{userId:string;username:string;displayName:string;avatarUrl:string|null;progressStatus:string}>};

export default async function RenqPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) notFound();

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const { data: ranking } = isUuid
    ? await supabase.from("rankings").select("*").eq("id", id).is("deleted_at",null).maybeSingle()
    : await supabase.from("rankings").select("*").eq("public_slug", id).maybeSingle();
  if (!ranking) notFound();
  const isOwner=ranking.user_id===user.id;
  const {data:multiplayerSessionRow}=await supabase.from("ranking_multiplayer_sessions").select("id").eq("ranking_id",ranking.id).maybeSingle(¶»§q«^