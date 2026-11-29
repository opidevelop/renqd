import {createClient} from "@/lib/supabase/server";
import {SlayoffGame} from "@/components/drag-race/slayoff-game";
import {loadDragRaceMusicCatalog} from "@/lib/drag-race/music-catalog";
export const dynamic="force-dynamic";
export default async function SlayoffPage(){
 const db=await createClient();
 const catalog=await loadDragRaceMusicCatalog(db);
 return <SlayoffGame franchises={catalog.franchises} seasons={catalog.seasons} queens={catalog.queens}/>;
}
