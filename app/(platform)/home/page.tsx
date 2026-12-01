import Link from "next/link";
import {HomeResumeActions} from "@/components/home-resume-actions";
import {BrandQueenImage} from "@/components/drag-race/brand-queen-image";
import {DRAG_RACE_BRAND_IMAGES} from "@/lib/drag-race/brand-art";
import {createClient} from "@/lib/supabase/server";
import {Music2,Gamepad2,Clapperboard,BookOpen,Trophy,Sparkles,Plus,ArrowUpRight,Clock3,Users} from "lucide-react";
const cats=[{title:"Musica",id:"music",detail:"Album, artisti e canzoni",tone:"music",icon:Music2},{title:"Videogiochi",id:"games",detail:"Giochi, saghe e personaggi",tone:"games",icon:Gamepad2},{title:"Film e serie",id:"film",detail:"Film, serie e franchise",tone:"film",icon:Clapperboard},{title:"Libri",id:"books",detail:"Autori, romanzi e saghe",tone:"books",icon:BookOpen},{title:"Sport",id:"sport",detail:"Atleti, squadre e competizioni",tone:"sport",icon:Trophy},{title:"Lista personalizzata",id:"custom",detail:"Crea una lista senza limiti",tone:"custom",icon:Sparkles}];
type ResumeEntry={id:string;title:string|null;mode:string;kind:"draft"|"session";status:string;settings:Record<string,unknown>};
export default async function PlatformHomePage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 const [{data:drafts},{data:participantRows}]=user?await Promise.all([
  supabase.from("rankings").select("id,title,mode,settings,updated_at,created_at").eq("user_id",user.id).eq("status","DRAFT").is("deleted_at",null).order("updated_at",{ascendi¶»§q«^