import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAccountAccess } from "@/lib/supabase/authorization";
import type { CatalogEntity, CatalogItem } from "@/lib/catalog/types";
import { loadRealityContestants } from "@/lib/catalog/reality-sources";

type TmdbImage = string | null | undefined;
type TmdbMovie = { id:number; title:string; original_title?:string; release_date?:string; poster_path?:TmdbImage; overview?:string };
type TmdbShow = { id:number; name:string; original_name?:string; first_air_date?:string; poster_path?:TmdbImage; overview?:string; created_by?:Array<{id:number;name:string;profile_path?:TmdbImage}> };
type TmdbPerson = { id:number; name:string; known_for_department?:string; profile_path?:TmdbImage; known_for?:Array<{title?:string;name?:string}> };
type TmdbCollection = { id:number; name:string; poster_path?:TmdbImage; parts?:TmdbMovie[] };
type TmdbCredits = { cast?:Array<TmdbMovie & {character?:string}>; crew?:Array<TmdbMovie & {job?:string;department?:string}> };
type TmdbSeason = {id:number;name:string;overview?:string;poster_path?:TmdbImage;season_number:number;air_date?:string;episode_count?:number};
type TmdbShowDetails = {id:number;name:string;poster_path?:TmdbImage;seasons?:TmdbSeason[]};
type TmdbCastPerson = {id:number;name:string;profile_path?:TmdbImage;known_for_department?:string};
type TmdbSeasonCastPerson = TmdbCastPerson & {character?:string};
type TmdbSeasonCredits = {cast?:TmdbSeasonCastPerson[];guest_stars?:TmdbSeasonCastPerson[]};
type TmdbAggregateRole = {season_number?:number;episode_count?:number;character?:string};
type TmdbAggregateCastPerson = TmdbCastPerson & {roles?:TmdbAggregateRole[];total_episode_count?:number};
type TmdbAggregateCredits = {cast?:TmdbAggregateCastPerson[]};
const NON_CONTESTANT_CREDIT = /host|presenter|presentatore|conduttore|opinionist|giudice|judge|narrator|voce narrante|speaker/i;
function normalizePersonName(value:string){return value.normalize("NFKD").replace(/\p{Diacritic}/gu,"").toLocaleLowerCase().replace(/[^a-z0-9]+/g," ").trim();}
function isNonContestantCredit(value?:string){return Boolean(value&&NON_CONTESTANT_CREDIT.test(value));}
function keepRealityContestant(person:TmdbAggregateCastPerson|TmdbSeasonCastPerson){
 if("roles" in person && person.roles?.some(role=>isNonContestantCredit(role.character)))return false;
 if("character" in person && isNonContestantCredit(person.character))return false;
 return true;
}
async function attachTmdbPersonImages<T extends {title:string;imageUrl?:string}>(items:T[]):Promise<T[]>{
 const output=items.map(item=>({...item}));
 const missing=output.map((item,index)=>({item,index})).filter(entry=>!entry.item.imageUrl);
 for(let offset=0;offset<missing.length;offset+=5){
  await Promise.all(missing.slice(offset,offset+5).map(async({item,index})=>{
   try{
    const result=await tmdb<{results:TmdbPerson[]}>("/search/person",{query:item.title,include_adult:"false"});
    const key=normalizePersonName(item.title);
    const exact=(result.results??[]).find(person=>normalizePersonName(person.name)===key&&person.profile_path);
    if(exact)output[index].imageUrl=image(exact.profile_path);
   }catch{/* Wiki roster remains usable without an optional profile photo. */}
  }));
 }
 return output;
}

const API="https://api.themoviedb.org/3";
const IMAGE="https://image.tmdb.org/t/p/w500";
const LANGUAGE="it-IT";
function image(path:TmdbImage){return path?IMAGE+path:undefined;}
function year(date?:string){return date&&/^\d{4}/.test(date)?date.slice(0,4):"";}
function safeText(value:string){return value.trim().slice(0,100);}
async function tmdb<T>(path:string,params:Record<string,string>={}):Promise<T>{
 const token=process.env.TMDB_API_READ_ACCESS_TOKEN||process.env.TMDB_ACCESS_TOKEN;
 if(!token)throw new Error("TMDB_NOT_CONFIGURED");
 const url=new URL(API+path);
 for(const [key,value] of Object.entries({language:LANGUAGE,...params}))url.searchParams.set(key,value);
 const response=await fetch(url,{headers:{Accept:"application/json",Authorization:"Bearer "+token},next:{revalidate:3600}});
 if(!response.ok)throw new Error("TMDB returned "+response.status);
 return response.json() as Promise<T>;
}
function movieEntity(movie:TmdbMovie):CatalogEntity{return{id:String(movie.id),title:movie.title,subtitle:[year(movie.release_date),movie.original_title&&movie.original_title!==movie.title?movie.original_title:""].filter(Boolean).join(" · ")||"Film",imageUrl:image(movie.poster_path),provider:"tmdb",payload:{tmdbId:movie.id,mediaType:"movie"}};}
function showEntity(show:TmdbShow):CatalogEntity{return{id:String(show.id),title:show.name,subtitle:[year(show.first_air_date),show.original_name&&show.original_name!==show.name?show.original_name:""].filter(Boolean).join(" · ")||"Serie TV",imageUrl:image(show.poster_path),provider:"tmdb",payload:{tmdbId:show.id,mediaType:"tv"}};}
function personEntity(person:TmdbPerson,contentType:string):CatalogEntity{return{id:String(person.id),title:person.name,subtitle:[person.known_for_department,person.known_for?.slice(0,2).map(item=>item.title??item.name).filter(Boolean).join(", ")].filter(Boolean).join(" · ")||contentType,imageUrl:image(person.profile_path),provider:"tmdb",payload:{tmdbId:person.id,personName:person.name}};}
function collectionEntity(collection:TmdbCollection):CatalogEntity{return{id:String(collection.id),title:collection.name,subtitle:"Saga cinematografica",imageUrl:image(collection.poster_path??collection.parts?.[0]?.poster_path),provider:"tmdb",payload:{tmdbId:collection.id}};}
function movieItem(movie:TmdbMovie):Omit<CatalogItem,"selected"|"source">{return{id:String(movie.id),title:movie.title,subtitle:year(movie.release_date)||"Film",imageUrl:image(movie.poster_path),payload:{tmdbId:movie.id,mediaType:"movie"}};}
function showItem(show:TmdbShow):Omit<CatalogItem,"selected"|"source">{return{id:String(show.id),title:show.name,subtitle:year(show.first_air_date)||"Serie TV",imageUrl:image(show.poster_path),payload:{tmdbId:show.id,mediaType:"tv"}};}
async function searchMovies(query:string,page:number){const data=await tmdb<{results:TmdbMovie[];total_pages:number}>("/search/movie",{query,page:String(page),include_adult:"false",region:"IT"});return{entities:(data.results??[]).map(movieEntity),hasMore:page<data.total_pages,nextOffset:page+1};}
async function searchShows(query:string,page:number){const data=await tmdb<{results:TmdbShow[];total_pages:number}>("/search/tv",{query,page:String(page),include_adult:"false"});return{entities:(data.results??[]).map(showEntity),hasMore:page<data.total_pages,nextOffset:page+1};}
async function searchPeople(query:string,contentType:string,page:number){const data=await tmdb<{results:TmdbPerson[];total_pages:number}>("/search/person",{query,page:String(page),include_adult:"false"});return{entities:(data.results??[]).map(person=>personEntity(person,contentType)),hasMore:page<data.total_pages,nextOffset:page+1};}
async function searchCollections(query:string,page:number){const data=await tmdb<{results:TmdbCollection[];total_pages:number}>("/search/collection",{query,page:String(page)});return{entities:(data.results??[]).map(collectionEntity),hasMore:page<data.total_pages,nextOffset:page+1};}
async function searchEntities(query:string,contentType:string,page:number){
 if(contentType==="Film")return searchMovies(query,page);
 if(contentType==="Reality TV")return searchShows(query,page);
 if(contentType==="Serie TV")return searchShows(query,page);
 if(contentType==="Saghe cinematografiche")return searchCollections(query,page);
 if(["Registi","Attori","Creatori"].includes(contentType))return searchPeople(query,contentType,page);
 throw new Error("Unsupported film and TV catalog type");
}
async function loadRealitySeasonCast(showId:number,seasonNumber:number,showTitle:string){
 const wikiItems=await loadRealityContestants(showTitle,seasonNumber);
 // Temporary diagnostic mode: only Wikipedia may provide reality contestants and images.
 if(!wikiItems.length)return [];
 return wikiItems.map(person=>({id:person.id,title:person.title,subtitle:showTitle+" · Stagione "+seasonNumber,imageUrl:person.imageUrl,payload:{tmdbId:showId,mediaType:"reality-contestant",sourceProvider:person.sourceProvider,sourceUrl:person.sourceUrl,sourcePageTitle:person.sourcePageTitle,seasonNumbers:[seasonNumber]}}));
 /* TMDB cast fallback intentionally disabled during the Wikipedia-only diagnostic.
 const path="/tv/"+showId+"/season/"+seasonNumber;
 const aggregate=await tmdb<TmdbAggregateCredits>(path+"/aggregate_credits");
 let cast:TmdbSeasonCastPerson[]=(aggregate.cast??[]).filter(keepRealityContestant);
 if(cast.length<3){
  const credits=await tmdb<TmdbSeasonCredits>(path+"/credits");
  cast=[...(credits.cast??[]),...(credits.guest_stars??[])].filter(keepRealityContestant);
 }
 // A one-person or two-person result is not a credible reality cast: it is commonly just the host/presenter in TMDB credits.
 if(cast.length<3)return [];
 const unique=new Map<number,TmdbSeasonCastPerson>();
 for(const person of cast)if(person?.id&&person.name)unique.set(person.id,person);
 return [...unique.values()].map(person=>({id:"tmdb-person-"+person.id,title:person.name,subtitle:showTitle+" · Stagione "+seasonNumber,imageUrl:image(person.profile_path),payload:{tmdbId:showId,tmdbPersonId:person.id,seasonNumbers:[seasonNumber],mediaType:"reality-contestant"}}));
 */
}
async function loadAllRealityCast(showId:number,showTitle:string){
 let details:TmdbShowDetails|undefined;
 try{details=await tmdb<TmdbShowDetails>("/tv/"+showId);}catch{/* Wiki sources can still provide the complete roster. */}
 const seasons=(details?.seasons??[]).filter(season=>season.season_number>0);
 let wikiItems=await loadRealityContestants(showTitle);
 if(seasons.length){
  const coveredCounts=new Map<number,number>();
  for(const person of wikiItems)for(const seasonNumber of person.seasonNumbers)coveredCounts.set(seasonNumber,(coveredCounts.get(seasonNumber)??0)+1);
  const missing=seasons.filter(season=>(coveredCounts.get(season.season_number)??0)<2);
  for(let offset=0;offset<missing.length;offset+=4){
   const batch=await Promise.all(missing.slice(offset,offset+4).map(season=>loadRealityContestants(showTitle,season.season_number)));
   for(const seasonItems of batch)wikiItems.push(...seasonItems);
  }
 }
 if(wikiItems.length){
  const merged=new Map<string,(typeof wikiItems)[number]>();
  for(const person of wikiItems){
   const key=normalizePersonName(person.sourcePageTitle||person.title);
   const existing=merged.get(key);
   if(existing){
    existing.seasonNumbers=[...new Set([...existing.seasonNumbers,...person.seasonNumbers])].sort((a,b)=>a-b);
    if(!existing.imageUrl&&person.imageUrl)existing.imageUrl=person.imageUrl;
   }else merged.set(key,{...person,seasonNumbers:[...person.seasonNumbers]});
  }
  wikiItems=[...merged.values()];
  // Keep Wikipedia images as-is: TMDB person lookup is disabled in this diagnostic.
  const resolvedShowTitle=details?.name||showTitle;
  return wikiItems.map(person=>({id:person.id,title:person.title,subtitle:person.seasonNumbers.length?resolvedShowTitle+" · "+person.seasonNumbers.map(number=>"S"+number).join(", "):resolvedShowTitle,imageUrl:person.imageUrl,payload:{tmdbId:showId,mediaType:"reality-contestant",sourceProvider:person.sourceProvider,sourceUrl:person.sourceUrl,sourcePageTitle:person.sourcePageTitle,seasonNumbers:person.seasonNumbers}}));
 }
 return [];
 /* TMDB cast fallback intentionally disabled during the Wikipedia-only diagnostic.
 if(!details)details=await tmdb<TmdbShowDetails>("/tv/"+showId);
 const resolvedShowTitle=details.name||showTitle;
 const resolvedSeasons=(details.seasons??[]).filter(season=>season.season_number>0);
 const aggregate=await tmdb<TmdbAggregateCredits>("/tv/"+showId+"/aggregate_credits");
 const people=new Map<number,{person:TmdbAggregateCastPerson;seasons:number[]}>();
 for(const person of (aggregate.cast??[]).filter(keepRealityContestant)){
  if(!person?.id||!person.name)continue;
  const seasonNumbers=[...new Set((person.roles??[]).map(role=>role.season_number).filter((number):number is number=>typeof number==="number"&&Number.isInteger(number)&&number>0))].sort((a,b)=>a-b);
  people.set(person.id,{person,seasons:seasonNumbers});
 }
 // Do not accept a tiny aggregate result as a complete cast; query every season instead.
 if(people.size<3){
  people.clear();
  for(let index=0;index<resolvedSeasons.length;index+=4){
   const batch=await Promise.all(resolvedSeasons.slice(index,index+4).map(season=>tmdb<TmdbAggregateCredits>("/tv/"+showId+"/season/"+season.season_number+"/aggregate_credits")));
   batch.forEach((entry,batchIndex)=>{
    const seasonNumber=resolvedSeasons[index+batchIndex].season_number;
    for(const person of (entry.cast??[]).filter(keepRealityContestant)){
     if(!person?.id||!person.name)continue;
     const existing=people.get(person.id);
     if(existing){if(!existing.seasons.includes(seasonNumber))existing.seasons.push(seasonNumber);}
     else people.set(person.id,{person,seasons:[seasonNumber]});
    }
   });
  }
 }
 if(people.size<3)return [];
 return [...people.values()].map(({person,seasons:seasonNumbers})=>({id:"tmdb-person-"+person.id,title:person.name,subtitle:resolvedShowTitle+" · "+(seasonNumbers.length?seasonNumbers.map(number=>"S"+number).join(", "):"Partecipante"),imageUrl:image(person.profile_path),payload:{tmdbId:showId,tmdbPersonId:person.id,seasonNumbers,mediaType:"reality-contestant"}}));
 */
}
async function loadItems(payload:Record<string,unknown>,contentType:string){
 const id=Number(payload.tmdbId);
 if(!Number.isSafeInteger(id)||id<=0)throw new Error("Invalid TMDB identifier");
 if(contentType==="Saghe cinematografiche"){
  const data=await tmdb<TmdbCollection>("/collection/"+id);
  return(data.parts??[]).sort((a,b)=>(a.release_date??"").localeCompare(b.release_date??"")).map(movieItem);
 }
 if(contentType==="Registi"||contentType==="Attori"){
  const credits=await tmdb<TmdbCredits>("/person/"+id+"/movie_credits");
  const movies=contentType==="Registi"?(credits.crew??[]).filter(item=>item.job==="Director"):(credits.cast??[]);
  const unique=new Map<number,TmdbMovie>();for(const movie of movies)unique.set(movie.id,movie);
  return[...unique.values()].sort((a,b)=>(a.release_date??"").localeCompare(b.release_date??"")).map(movieItem);
 }
 if(contentType==="Reality TV - season"){
  const seasonNumber=Number(payload.seasonNumber);if(!Number.isSafeInteger(seasonNumber)||seasonNumber<1)throw new Error("Invalid reality season number");
  return loadRealitySeasonCast(id,seasonNumber,String(payload.showTitle??"Reality TV"));
 }
 if(contentType==="Reality TV - all")return loadAllRealityCast(id,String(payload.showTitle??"Reality TV"));
 if(contentType==="Creatori"){
  const credits=await tmdb<TmdbCredits>("/person/"+id+"/tv_credits");
  const shows=(credits.crew??[]).filter(item=>["Creator","Co-Creator","Series Creator"].includes(item.job??""));
  const unique=new Map<number,TmdbMovie>();for(const show of shows)unique.set(show.id,show);
  return[...unique.values()].sort((a,b)=>(a.release_date??"").localeCompare(b.release_date??"")).map(item=>({id:String(item.id),title:(item as unknown as TmdbShow).name??item.title,subtitle:year((item as unknown as TmdbShow).first_air_date??item.release_date)||"Serie TV",imageUrl:image(item.poster_path),payload:{tmdbId:item.id,mediaType:"tv"}}));
 }
 throw new Error("Unsupported TMDB catalog action");
}
export async function GET(request:NextRequest){
  const supabase = await createClient();
  const { user, status } = await getAccountAccess(supabase);
  if (!user) return Response.json({ error: "Sessione scaduta." }, { status: 401 });
  if (status !== "APPROVED") return Response.json({ error: "Account non ancora abilitato." }, { status: 403 });

 const params=request.nextUrl.searchParams;
 const action=params.get("action");
 const contentType=params.get("contentType")??"";
 if(params.get("provider")!=="tmdb"||!["Film","Serie TV","Reality TV","Reality TV - season","Reality TV - all","Saghe cinematografiche","Registi","Attori","Creatori"].includes(contentType))return Response.json({error:"Unsupported film and TV catalog request."},{status:400});
 try{
  if(action==="seasons"&&contentType==="Reality TV"){
   const raw=params.get("payload");if(!raw||raw.length>2000)return Response.json({error:"Reality show payload is missing or invalid."},{status:400});
   const payload=JSON.parse(raw) as Record<string,unknown>;const id=Number(payload.tmdbId);if(!Number.isSafeInteger(id)||id<=0)return Response.json({error:"Invalid TMDB identifier"},{status:400});
   const details=await tmdb<TmdbShowDetails>(`/tv/${id}`);
   const entities=(details.seasons??[]).filter(season=>season.season_number>0).sort((a,b)=>a.season_number-b.season_number).map(season=>({id:`${id}:season:${season.season_number}`,title:`${details.name} ${season.season_number}`,subtitle:[year(season.air_date),season.episode_count?`${season.episode_count} episodi`:""].filter(Boolean).join(" · ")||season.name,imageUrl:image(season.poster_path??details.poster_path),provider:"tmdb",payload:{tmdbId:id,seasonNumber:season.season_number,showTitle:details.name,seasonName:season.name}} as CatalogEntity));
   return Response.json({entities,hasMore:false,nextOffset:0},{headers:{"Cache-Control":"private, max-age=300, stale-while-revalidate=600"}});
  }
  if(action==="search"){
   const query=safeText(params.get("query")??"");
   if(query.length<2)return Response.json({error:"La ricerca deve contenere almeno 2 caratteri."},{status:400});
   const page=Math.max(1,Math.min(500,Number(params.get("offset")??1)||1));
   const result=await searchEntities(query,contentType,page);
   return Response.json(result,{headers:{"Cache-Control":"private, max-age=300, stale-while-revalidate=600"}});
  }
  if(action==="items"){
   const raw=params.get("payload");
   if(!raw||raw.length>2000)return Response.json({error:"Catalog item payload is missing or invalid."},{status:400});
   const payload=JSON.parse(raw) as Record<string,unknown>;
   const items=await loadItems(payload,contentType);
   return Response.json({items},{headers:{"Cache-Control":"private, no-store, max-age=0"}});
  }
  return Response.json({error:"Unsupported catalog action."},{status:400});
 }catch(error){
  const message=error instanceof Error?error.message:"TMDB provider error";
  if(message==="TMDB_NOT_CONFIGURED")return Response.json({error:"Catalogo Film e Serie TV non configurato: aggiungi TMDB_API_READ_ACCESS_TOKEN su Vercel."},{status:503});
  const upstreamStatus=Number(message.match(/returned (\d{3})/)?.[1]??0);
  return Response.json({error:message},{status:upstreamStatus===429?503:502});
 }
}
