import {createClient} from "@/lib/supabase/server";
import {SlayoffGame} from "@/components/drag-race/slayoff-game";
import {loadLegacyBackedDragRaceCatalog} from "@/lib/drag-race/legacy-backed-catalog";
export const dynamic="force-dynamic";
export default async function SlayoffPage(){
 const db=await createClient();
 const catalog=await loadLegacyBackedDragRaceCatalog(db);
 return <SlayoffGame franchises={catalog.franchises} seasons={catalog.seasons} queens={catalog.queens}/>;
}
