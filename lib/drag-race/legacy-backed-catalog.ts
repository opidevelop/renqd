import { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

export type LegacyBackedFranchise = {
  code: string;
  name: string;
  region: string;
  flag: string;
};

export type LegacyBackedSeason = {
  id: string;
  franchise_code: string;
  season_number: number;
  name: string;
  year: number | null;
  cast_ids: string[];
};

export type LegacyBackedQueen = {
  id: string;
  name: string;
  aliases: string[];
  image_url: string | null;
  franchiseCodes: string[];
};

export async function loadLegacyBackedDragRaceCatalog(db: Db) {
  const [franchisesResult,seasonsResult,queenResult,seasonCrosswalkResult,queenCrosswalkResult,legacySeasonsResult,legacyQueensResult] = await Promise.all([
    db.from("drag_race_catalog_franchises").select("id,name,country_name,flag_emoji,metadata"),
    db.from("drag_race_catalog_seasons").select("id,franchise_id,season_number,name,year"),
    db.from("drag_race_catalog_queens").select("id,name,aliases,image_url"),
    db.from("drag_race_catalog_legacy_crosswalk").select("legacy_id,catalog_entity_id").eq("legacy_entity_type","SEASON").eq("match_status","MATCHED"),
    db.from("drag_race_catalog_legacy_crosswalk").select("legacy_id,catalog_entity_id").eq("legacy_entity_type","QUEEN").eq("match_status","MATCHED"),
    db.from("drag_race_seasons").select("id,franchise_code,season_number,name,year,cast_ids").range(0,4999),
    db.from("drag_race_queens").select("id,name,aliases,image_url").range(0,4999),
  ]);

  const results=[franchisesResult,seasonsResult,queenResult,seasonCrosswalkResult,queenCrosswalkResult,legacySeasonsResult,legacyQueensResult];
  const failed=results.find(result=>result.error);
  if(failed?.error)throw new Error("Catalogo Drag Race non disponibile: "+failed.error.message);

  const catalogFranchises=franchisesResult.data??[];
  const catalogSeasons=seasonsResult.data??[];
  const catalogQueens=queenResult.data??[];
  const legacySeasonById=new Map((legacySeasonsResult.data??[]).map(item=>[item.id,item]));
  const catalogFranchiseById=new Map(catalogFranchises.map(item=>[item.id,item]));
  const catalogSeasonById=new Map(catalogSeasons.map(item=>[item.id,item]));
  const catalogQueenById=new Map(catalogQueens.map(item=>[item.id,item]));

  const legacySeasonIdByCatalogId=new Map((seasonCrosswalkResult.data??[]).map(item=>[item.catalog_entity_id,item.legacy_id]));
  const legacyQueenIdByCatalogId=new Map((queenCrosswalkResult.data??[]).map(item=>[item.catalog_entity_id,item.legacy_id]));
  const legacyQueenById=new Map((legacyQueensResult.data??[]).map(item=>[item.id,item]));

  const seasons:LegacyBackedSeason[]=[];
  const mappedFranchiseIds=new Set<string>();
  const franchiseCodeByCatalogId=new Map<string,string>();

  for(const season of catalogSeasons){
    const legacyId=legacySeasonIdByCatalogId.get(season.id);
    const legacy=legacyId?legacySeasonById.get(legacyId):null;
    const franchise=catalogFranchiseById.get(season.franchise_id);
    const metadata=franchise?.metadata as Record<string,unknown>|null;
    const code=typeof metadata?.legacy_code==="string"?metadata.legacy_code:"";
    if(!legacy||!franchise||!code)continue;
    mappedFranchiseIds.add(franchise.id);
    franchiseCodeByCatalogId.set(franchise.id,code);
    seasons.push({
      id:legacy.id,
      franchise_code:code,
      season_number:season.season_number,
      name:season.name,
      year:season.year??null,
      cast_ids:legacy.cast_ids??[],
    });
  }

  seasons.sort((a,b)=>a.franchise_code.localeCompare(b.franchise_code)||a.season_number-b.season_number);
  const franchises:LegacyBackedFranchise[]=catalogFranchises.flatMap(franchise=>{
    if(!mappedFranchiseIds.has(franchise.id))return [];
    const metadata=franchise.metadata as Record<string,unknown>|null;
    const code=typeof metadata?.legacy_code==="string"?metadata.legacy_code:"";
    if(!code)return [];
    return [{
      code,
      name:franchise.name,
      region:franchise.country_name??"International",
      flag:franchise.flag_emoji??"🌍",
    }];
  }).sort((a,b)=>a.name.localeCompare(b.name));

  const franchiseCodesByQueen=new Map<string,string[]>();
  for(const season of seasons){
    for(const queenId of season.cast_ids){
      const codes=franchiseCodesByQueen.get(queenId)??[];
      if(!codes.includes(season.franchise_code))codes.push(season.franchise_code);
      franchiseCodesByQueen.set(queenId,codes);
    }
  }

  const queens:LegacyBackedQueen[]=[];
  for(const [catalogId,legacyId] of legacyQueenIdByCatalogId){
    const catalogQueen=catalogQueenById.get(catalogId);
    const legacyQueen=legacyQueenById.get(legacyId);
    if(!catalogQueen||!legacyQueen)continue;
    const aliases=Array.from(new Set([...(catalogQueen.aliases??[]),...(legacyQueen.aliases??[])].filter(Boolean)));
    queens.push({
      id:legacyId,
      name:catalogQueen.name,
      aliases,
      image_url:catalogQueen.image_url??legacyQueen.image_url??("/api/drag-race/queen-image?id="+encodeURIComponent(legacyId)),
      franchiseCodes:franchiseCodesByQueen.get(legacyId)??[],
    });
  }
  queens.sort((a,b)=>a.name.localeCompare(b.name));

  return {franchises,seasons,queens};
}
