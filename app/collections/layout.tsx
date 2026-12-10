import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {PlatformShell} from "@/components/platform-shell";
import type {BannerArtSettings} from "@/components/banner-art-editor";
import {getProfileMediaUrl} from "@/lib/supabase/profile-media";
import "../(platform)/renq-data-lifecycle.css";
import "../(platform)/platform.css";
import "../renqd-identity.css";
import "../(platform)/multiplayer.css";
import "../(platform)/profile-phase5.css";
import "../(platform)/inbox.css";
import "../(platform)/admin-management.css";
import "../(platform)/moderation.css";
import "../(platform)/social.css";
import "../(platform)/pokemon.css";
import "../(platform)/drag-race.css";
import "../(platform)/drag-race/game.css";
import "../(platform)/drag-race/lalaparuza.css";
import "../(platform)/drag-race/slayoff.css";
import "../(platform)/drag-race/guess-them-all.css";
import "../(platform)/drag-race/track-record.css";
import "../(platform)/drag-race/visual-system.css";
import "../(platform)/admin-visual.css";
export const dynamic="force-dynamic";
export default async function CollectionsLayout({children}:{children:React.ReactNode}){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const {data:profile,error}=await supabase.from("profiles").select("username,role,status").eq("id",user.id).maybeSingle();
 if(error||!profile)redirect("/login?error=profile");
 if(profile.status!=="APPROVED"){const status=profile.status==="PENDING"?"pending":profile.status==="REJECTED"?"rejected":"suspended";redirect("/login?status="+status);}
 let {data:publicProfile}=await supabase.from("public_profiles").select("user_id,avatar_url,display_name,media_settings").eq("user_id",user.id).maybeSingle();
 if(!publicProfile){const {data:created}=await supabase.from("public_profiles").insert({user_id:user.id,username:profile.username,display_name:profile.username}).select("user_id,avatar_url,display_name...[truncated]