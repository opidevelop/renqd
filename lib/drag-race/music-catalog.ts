import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

export async function loadDragRaceMusicCatalog(db: Db) {
  const [franchiseResult, seasonResult, queenResult, participationResult] = await Promise.all([
    db.from("drag_race_catalog_franchises").select("id,name,image_url,country_name,flag_emoji,usage_count,metadata").order("sort_order").order("name"),
    db.from("drag_race_catalog_seasons").select("id,franchise_id,season_number,name,year").order("season_number").range(0,4999),
    db.from("drag_race_catalog_queens").select("id,name,aliases,image_url").neq("identity_status","MERGED").order("name").range(0,4999),
    db.from("drag_race_catalog_participations").select("season_id,queen_id").range(0,9999),
  ]);
  const failed=[franchiseResult,seasonResult,queenResult,participationResult].find(result=>result.error);
  if(failed?.error)throw new Error("Catalogo musicale Drag Race non disponibile: "+failed.error.message);

  const franchiseRows=franchiseResult.data??[];
  const seasonRows=seasonResult.data??[];
  const queenRows=queenResult.data??[];
  const franchiseById=new Map(franchiseRows.map(row=>[row.id,row]));
  const queenById=new Map(queenRows.map(row=>[row.id,row]));
  const castBySeason=new Map<string,string[]>();
  for(const item of participationResult.data??[]){
    if(!queenById.has(item.queen_id))continue;
    const cast=castBySeason.get(item.season_id)??[];
    cast.push(item.queen_id);
    castBySeason.set(item.season_id,cast);
  }

  const franchises=franchiseRows.map(row=>{
    const metadata=row.metadata as Record<string,unknown>|null;
    const code=typeof metadata?.legacy_code==="string"&&metadata.legacy_code.trim()
      ? metadata.legacy_code : "catalog-"+row.id;
    return {code,name:row.name,image_url:row.image_url??null,region:row.country_name??"International",flag:row.flag_emoji??"🌍",usage_count:row.usage_count??0};
  });
  const codeByFranchise=new Map(franchiseRows.map(row=>{
    const metadata=row.metadata as Record<string,unknown>|null;
    const code=typeof metadata?.legacy_code==="string"&&metadata.legacy_code.trim()
      ? metadata.legacy_code : "catalog-"+row.id;
    return [row.id,code] as const;
  }));
  const seasons=seasonRows.flatMap(row=>{
    const castIds=castBySeason.get(row.id)??[];
    const franchiseCode=codeByFranchise.get(row.franchise_id);
    if(!franchiseCode||castIds.length===0)return [];
    return [{id:row.id,franchise_code:franchiseCode,season_number:row.season_number,name:row.name,year:row.year??null,cast_ids:castIds}];
  });
  const franchiseCodesByQueen=new Map<string,string[]>();
  for(const season of seasons)for(const queenId of season.cast_ids){
    const codes=franchiseCodesByQueen.get(queenId)??[];
    if(!codes.includes(season.franchise_code))codes.push(season.franchise_code);
    franchiseCodesByQueen.set(queenId,codes);
  }
  const queens=queenRows.map(row=>({
    id:row.id,name:row.name,aliases:row.aliases??[],image_url:row.image_url??null,
    franchiseCodes:franchiseCodesByQueen.get(row.id)??[],
  }));
  return {franchises,seasons,queens};
}
