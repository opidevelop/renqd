import {createClient} from "@/lib/supabase/server";
import {LipsyncForYourLifeGame} from "@/components/drag-race/lipsync-for-your-life-game";
import {loadLegacyBackedDragRaceCatalog} from "@/lib/drag-race/legacy-backed-catalog";
export const dynamic="force-dynamic";
export default async function LipsyncForYourLifePage(){
 const db=await createClient();
 const catalog=await loadLegacyBackedDragRaceCatalog(db);
 return <LipsyncForYourLifeGame franchises={catalog.franchises} seasons={catalog.seasons} queens={catalog.queens}/>;
}
