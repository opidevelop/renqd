import {createClient} from "@/lib/supabase/server";
import {DragRaceSeasonSimulator} from "@/components/drag-race/season-simulator";
import {loadDragRaceMusicCatalog} from "@/lib/drag-race/music-catalog";
export const dynamic="force-dynamic";
export default async function SeasonSimulatorPage(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)return null;
 const [catalog,saved,score,active]=await Promise.all([
  loadDragRaceMusicCatalog(db),
  db.from("drag_race_saved_seasons").select("id,title,created_at,statistics").eq("owner_id",user.id).order("created_at",{ascending:false}).limit(30),
  db.from("drag_race_track_record_scoring_rules").select("placement_key,label,score,color,sort_order").order("sort_order"),
  db.from("drag_race_sessions").select("id,created_at,config,state").eq("user_id",user.id).eq("mode","SEASON_SIMULATOR").eq("status","ACTIVE").order("updated_at",{ascending:false}).limit(10)
 ]);
 return <DragRaceSeasonSimulator userId={user.id} franchises={catalog.franchises} seasons={catalog.seasons} queens={catalog.queens.map(q=>({...q,image_url:q.image_url??("/api/drag-race/queen-image?id="+encodeURIComponent(q.id))}))} savedSeasons={(saved.data??[]) as Array<{id:string;title:string;created_at:string;statistics:Record<string,unknown>}>} activeSessions={(active.data??[]) as Array<{id:string;created_at:string;config:Record<string,unknown>;state:Record<string,unknown>}>} scoringRules={score.data??[]}/>;
}
