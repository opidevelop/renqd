import "../drag-race-catalog-admin.css";
import {createClient} from "@/lib/supabase/server";
import {DragRaceHub} from "@/components/drag-race/hub";
export const dynamic="force-dynamic";
export default async function DragRacePage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 const {data:profile}=user?await supabase.from("profiles").select("role,status").eq("id",user.id).maybeSingle():{data:null};
 const role=String(profile?.role??"");
 const canManageCatalog=profile?.status==="APPROVED"&&["OWNER","ADMIN"].includes(role);
 const isOwner=profile?.status==="APPROVED"&&role==="OWNER";
 const {data:latest}=canManageCatalog?await supabase.from("drag_race_catalog_sync_runs").select("status,created_at,franchise_count,season_count,queen_count,participation_count,duplicate_count,error_count").order("created_at",{ascending:false}).limit(1).maybeSingle():{data:null};
 const {data:catalogFranchises}=canManageCatalog?await supabase.from("drag_race_catalog_franchises").select("id,name,country_code").order("name"): {data:[]};
 return <DragRaceHub canManageCatalog={canManageCatalog} isOwner={isOwner} latestImport={latest??null} catalogFranchises={catalogFranchises??[]}/>;
}
