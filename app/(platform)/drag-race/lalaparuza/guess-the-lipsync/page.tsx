import {createClient} from "@/lib/supabase/server";
import {GuessTheLipsyncGame} from "@/components/drag-race/guess-the-lipsync-game";
import {loadDragRaceMusicCatalog} from "@/lib/drag-race/music-catalog";
export const dynamic="force-dynamic";
export default async function GuessTheLipsyncPage(){
 const db=await createClient();
 const catalog=await loadDragRaceMusicCatalog(db);
 return <GuessTheLipsyncGame franchises={catalog.franchises} seasons={catalog.seasons} queens={catalog.queens}/>;
}
