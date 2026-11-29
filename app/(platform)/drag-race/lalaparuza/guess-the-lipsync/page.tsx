import {createClient} from "@/lib/supabase/server";
import {GuessTheLipsyncGame} from "@/components/drag-race/guess-the-lipsync-game";
import {loadLegacyBackedDragRaceCatalog} from "@/lib/drag-race/legacy-backed-catalog";
export const dynamic="force-dynamic";
export default async function GuessTheLipsyncPage(){
 const db=await createClient();
 const catalog=await loadLegacyBackedDragRaceCatalog(db);
 return <GuessTheLipsyncGame franchises={catalog.franchises} seasons={catalog.seasons} queens={catalog.queens}/>;
}
