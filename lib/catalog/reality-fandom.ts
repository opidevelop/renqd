import type { CatalogEntity } from "@/lib/catalog/types";
import { parseRealityContestantsFromHtml } from "./reality-sources.ts";

type FandomWiki = { domain: string; apiUrl: string; title: string; url: string };
type SearchResult = { title: string; snippet?: string };
type ParseResult = { parse?: { title?: string; text?: { "*": string }; sections?: Array<{ index: string; line: string; level?: number }> } };
type ImageMetadata = { value?: string };
type ImageInfo = { url?: string; thumburl?: string; mime?: string; width?: number; height?: number; descriptionurl?: string; extmetadata?: Record<string, ImageMetadata> };
type ImagePage = { title?: string; pageimage?: string; pageprops?: { wikibase_item?: string }; thumbnail?: { source?: string }; original?: { source?: string }; images?: Array<{ title: string }>; imageinfo?: ImageInfo[] };
type ImageResult = { query?: { pages?: Record<string, ImagePage> } };

const COMMUNITY_API = "https://community.fandom.com/api/v1/Wikis/ByString";
const USER_AGENT = "Renqd/1.0 (reality catalog; https://renqd.app/attributions)";
const ORDINALS: Record<string, number> = {
  prima:1, primo:1, first:1, seconda:2, secondo:2, second:2, terza:3, terzo:3, third:3,
  quarta:4, quarto:4, fourth:4, quinta:5, quinto:5, fifth:5, sesta:6, sesto:6, sixth:6,
  settima:7, settimo:7, seventh:7, ottava:8, ottavo:8, eighth:8, nona:9, nono:9, ninth:9,
  decima:10, decimo:10, tenth:10, undicesima:11, undicesimo:11, eleventh:11,
  dodicesima:12, dodicesimo:12, twelfth:12,
};
const normalize = (value: string) => value.normalize("NFKD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function canonicalRealityTitle(value:string){
  const key=normalize(value);
  if(["isola","l isola","isola famosi","l isola famosi","isola dei famosi","l isola dei famosi"].includes(key))return "L'Isola dei Famosi";
  if(/^grande fratello(?: vip)?(?: italia)?$/.test(key))return key.includes("vip")?"Grande Fratello VIP":"Grande Fratello";
  return value.trim().replace(/\s+/g," ");
}

const titleFromHref = (href: string) => {
  try {
    const url = new URL(href, "https://example.fandom.com");
    const path = url.pathname.match(/^\/wiki\/(.+)$/i)?.[1];
    return decodeURIComponent(path ?? url.searchParams.get("title") ?? "").replace(/_/g," ");
  } catch { return ""; }
};
const textOf = (html: string) => html.replace(/<(?:sup|style|script)\b[^>]*>[\s\S]*?<\/(?:sup|style|script)>/gi," ").replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/gi,"&").replace(/&#39;|&apos;/gi,"'").replace(/&quot;/gi,'"').replace(/\s+/g," ").trim();
async function request<T>(url: URL): Promise<T> {
  const response = await fetch(url,{headers:{Accept:"application/json", "User-Agent":USER_AGENT},cache:"no-store"});
  if(!response.ok) throw new Error("Fandom returned "+response.status);
  return response.json() as Promise<T>;
}
function validDomain(value: unknown): string | null {
  if(typeof value!=="string") return null;
  try { const url=new URL(value.includes("://")?value:"https://"+value); return url.hostname.endsWith(".fandom.com")?url.hostname:null; }
  catch { return null; }
}
async function resolveWiki(showTitle:string):Promise<FandomWiki|null>{
  const configured=process.env.FANDOM_REALITY_WIKIS;
  if(configured){
    try{
      const map=JSON.parse(configured) as Record<string,string>;
      const entry=Object.entries(map).find(([name])=>normalize(name)===normalize(showTitle));
      const domain=entry?validDomain(entry[1]):null;
      if(domain)return{domain,apiUrl:"https://"+domain+"/api.php",title:showTitle,url:"https://"+domain};
    }catch{/* Invalid mapping: continue with curated and community discovery. */}
  }
  const curated:Array<{pattern:RegExp;domain:string;name:string}>=[
    {pattern:/^grande fratello(?: vip)?(?: italia)?$/,domain:"bigbrother.fandom.com",name:"Big Brother Wiki"},
    {pattern:/^(?:l )?isola(?: dei famosi)?$/,domain:"survivor.fandom.com",name:"Survivor Wiki"},
    {pattern:/isola dei famosi/,domain:"survivor.fandom.com",name:"Survivor Wiki"},
    {pattern:/the traitors/,domain:"thetraitors.fandom.com",name:"The Traitors Wiki"},
  ];
  const direct=curated.find(item=>item.pattern.test(normalize(showTitle)));
  if(direct){
    // Curated mappings are authoritative. Do not make a successful search depend on
    // a second, brittle title/category probe before the user can select the show.
    return{domain:direct.domain,apiUrl:"https://"+direct.domain+"/api.php",title:direct.name,url:"https://"+direct.domain};
  }
  let discoveryFailure:unknown=null;
  const aliases=new Set([showTitle]);
  const withoutCountry=showTitle.replace(/\b(italia|italian|uk|usa|us|brasil|brasile|francia|france|espana|spagna)\b/ig," ").replace(/\s+/g," ").trim();
  if(withoutCountry&&normalize(withoutCountry)!==normalize(showTitle))aliases.add(withoutCountry);
  if(/^(?:l )?isola(?: dei famosi)?$/i.test(normalize(showTitle))||/isola dei famosi/i.test(showTitle)){
    aliases.add("L'Isola dei Famosi");
    aliases.add("Isola dei Famosi");
    aliases.add("Survivor");
  }
  if(/grande fratello/i.test(showTitle))aliases.add("Big Brother");
  if(/the traitors/i.test(showTitle))aliases.add("The Traitors");
  const candidates=new Map<string,{wiki:FandomWiki;score:number}>();
  for(const query of aliases){
    try{
      const url=new URL(COMMUNITY_API);url.searchParams.set("query",query);url.searchParams.set("limit","20");
      const data=await request<{items?:Array<Record<string,unknown>>;wikis?:Array<Record<string,unknown>>}>(url);
      for(const item of data.items??data.wikis??[]){
        const domain=validDomain(item.domain??item.url??item.wiki_url),name=String(item.name??item.title??item.site_name??"");
        if(!domain||!name)continue;
        const wiki={domain,apiUrl:"https://"+domain+"/api.php",title:name,url:"https://"+domain};
        const normalizedName=normalize(name),tokens=normalize(query).split(" ").filter(word=>word.length>2);
        const overlap=tokens.filter(word=>normalizedName.includes(word)).length;
        const score=(normalizedName===normalize(query)?100:0)
          +(normalizedName.includes(normalize(query))||normalize(query).includes(normalizedName)?40:0)
          +(tokens.length?Math.round(60*overlap/tokens.length):0);
        const previous=candidates.get(domain);
        if(!previous||score>previous.score)candidates.set(domain,{wiki,score});
      }
    }catch(error){discoveryFailure=error;/* Try alternate franchise aliases. */}
  }
  for(const candidate of [...candidates.values()].sort((a,b)=>b.score-a.score)){
    if(candidate.score<25)continue;
    try{if(await hasRelevantShowPages(candidate.wiki,showTitle))return candidate.wiki;}
    catch(error){discoveryFailure=error;}
  }
  if(discoveryFailure)throw new Error("FANDOM_DISCOVERY_UNAVAILABLE: "+(discoveryFailure instanceof Error?discoveryFailure.message:"Community API request failed"));
  return null;
}
async function hasRelevantShowPages(wiki:FandomWiki,showTitle:string){
  const results=await Promise.all([showTitle,showTitle+" season",showTitle+" contestants"].map(query=>searchPages(wiki,query)));
  const categories:string[]=await searchPages(wiki,showTitle+" seasons","14");
  if(/^grande fratello(?: vip)?$/i.test(normalize(showTitle)))categories.push("Category:Italy Seasons");
  if(["isola dei famosi","l isola dei famosi"].includes(normalize(showTitle)))categories.push("Category:L'Isola dei Famosi Seasons");
  const members=await Promise.all([...new Set(categories)].map(category=>categoryMembers(wiki,category)));
  return [...results.flat(),...members.flat()].some(title=>normalize(title)===normalize(showTitle)||seasonNumber(title,showTitle)!==null);
}
async function api<T>(wiki:FandomWiki,params:Record<string,string>):Promise<T>{
  const url=new URL(wiki.apiUrl); for(const [key,value] of Object.entries(params)) url.searchParams.set(key,value);
  return request<T>(url);
}
async function searchPages(wiki:FandomWiki,query:string,namespace="0"):Promise<string[]>{
  const result=await api<{query?:{search?:SearchResult[]}}>(wiki,{action:"query",list:"search",srsearch:query,srnamespace:namespace,srlimit:"50",format:"json"});
  return (result.query?.search??[]).map(item=>item.title);
}
async function categoryMembers(wiki:FandomWiki,category:string){
  const titles:string[]=[];let continuation="";
  for(let page=0;page<6;page++){
    const params:Record<string,string>={action:"query",list:"categorymembers",cmtitle:category,cmtype:"page",cmlimit:"500",format:"json"};
    if(continuation)params.cmcontinue=continuation;
    const result=await api<{query?:{categorymembers?:Array<{title:string}>};continue?:{cmcontinue?:string}}>(wiki,params);
    titles.push(...(result.query?.categorymembers??[]).map(item=>item.title));
    continuation=result.continue?.cmcontinue??"";
    if(!continuation)break;
  }
  return titles;
}
async function mapWithConcurrency<T,R>(items:T[],limit:number,worker:(item:T)=>Promise<R>):Promise<R[]>{
  const results=new Array<R>(items.length);let cursor=0;
  const workers=Array.from({length:Math.min(limit,items.length)},async()=>{
    while(true){const index=cursor++;if(index>=items.length)return;results[index]=await worker(items[index]);}
  });
  await Promise.all(workers);return results;
}
function seasonNumber(value:string,showTitle?:string):number|null{
  const normalized=normalize(value);
  const base=showTitle?normalize(showTitle):"";
  const variants=new Set<string>(base?[base]:[]);
  if(base.startsWith("l "))variants.add(base.slice(2));else if(base.startsWith("isola "))variants.add("l "+base);
  if(base.includes(" italia"))variants.add(base.replace(" italia"," italy"));
  if(base.includes(" italy"))variants.add(base.replace(" italy"," italia"));
  const suffix=base
    ?[...variants].map(candidate=>normalized.startsWith(candidate+" ")?normalized.slice(candidate.length).trim():null).find(Boolean)??null
    :normalized;
  if(suffix===null||!suffix)return null;
  const explicit=suffix.match(/^(?:stagione|edizione|season|series|edition|cycle)\s*(\d{1,2})(?:\s|$)/)
    ??suffix.match(/^(\d{1,2})(?:st|nd|rd|th)?(?:\s+(?:edizione|stagione|season|series|edition|cycle))?$/);
  if(explicit){const number=Number(explicit[1]);return number>=1&&number<=100?number:null;}
  for(const [word,number] of Object.entries(ORDINALS)){
    if(new RegExp("^(?:"+word+")(?:\\s+(?:edizione|stagione|season|series|edition|cycle))?$|^(?:edizione|stagione|season|series|edition|cycle)\\s+"+word+"$").test(suffix))return number;
  }
  return null;
}
export function extractFandomSeasonNumber(value:string,showTitle?:string){return seasonNumber(value,showTitle);}

export function realityArtworkSeasonCandidates(titles: string[], showTitle: string, limit = 4) {
  return titles
    .map(title => ({ title, number: seasonNumber(title, showTitle) }))
    .filter((entry): entry is { title: string; number: number } => entry.number !== null)
    .sort((a, b) => b.number - a.number)
    .slice(0, Math.max(0, limit));
}

function isRosterSection(line:string){
  return /\b(contestants?|participants?|housemates?|castaways|cast|concorrenti?|partecipanti?|naufraghi?|naufraghe|queens?|survivors?)\b/i.test(line);
}
function sectionChildren(sections:NonNullable<ParseResult["parse"]>["sections"],sectionIndex:string){
  const list=sections??[],position=list.findIndex(section=>section.index===sectionIndex);
  if(position<0)return [];
  const parent=list[position],children:Array<{index:string;line:string;level?:number}>=[];
  for(const child of list.slice(position+1)){
    if(typeof parent.level==="number"&&typeof child.level==="number"&&child.level<=parent.level)break;
    children.push(child);
  }
  return children.length?children:[parent];
}
function sectionsForSeason(sections:NonNullable<ParseResult["parse"]>["sections"],number:number,showTitle?:string){
  const list=sections??[];
  const indexes=list.filter(section=>seasonNumber(section.line,showTitle)===number||seasonNumber(section.line)===number);
  const selected=new Set<string>();
  for(const item of indexes){
    const children=sectionChildren(list,item.index);
    const roster=children.filter(child=>isRosterSection(child.line));
    for(const target of roster.length?roster:children)selected.add(target.index);
  }
  return [...selected];
}
export function parseFandomContestantsFromHtml(html:string,showTitle:string,sourceUrl:string,number?:number){
  return parseRealityContestantsFromHtml(html,showTitle,"fandom",sourceUrl,number).map(person=>({
    title:person.title,sourcePageTitle:person.sourcePageTitle,sourceUrl:person.sourceUrl,seasonNumbers:person.seasonNumbers,
  }));
}
async function parsePage(wiki:FandomWiki,title:string):Promise<ParseResult>{
  return api<ParseResult>(wiki,{action:"parse",page:title,prop:"text|sections",format:"json"});
}
async function pagePeople(wiki:FandomWiki,pageTitle:string,showTitle:string,number?:number){
  const parsed=await parsePage(wiki,pageTitle); const page=parsed.parse; if(!page)return [];
  const pageUrl=wiki.url+"/wiki/"+encodeURIComponent((page.title??pageTitle).replace(/ /g,"_"));
  const sections=page.sections??[]; const htmls:Array<{html:string;number?:number}>=[];
  if(number!==undefined){
    const selected=sectionsForSeason(sections,number,showTitle);
    if(selected.length){
      for(const index of selected){
        const result=await api<ParseResult>(wiki,{action:"parse",page:page.title??pageTitle,section:index,prop:"text",format:"json"});
        if(result.parse?.text?.["*"]) htmls.push({html:result.parse.text["*"],number});
      }
    }else if(seasonNumber(page.title??pageTitle,showTitle)===number){
      const rosterSections=sections.filter(section=>isRosterSection(section.line));
      if(rosterSections.length){
        for(const section of rosterSections){
          for(const target of sectionChildren(sections,section.index)){
            const result=await api<ParseResult>(wiki,{action:"parse",page:page.title??pageTitle,section:target.index,prop:"text",format:"json"});
            if(result.parse?.text?.["*"])htmls.push({html:result.parse.text["*"],number});
          }
        }
      }else if(page.text?.["*"])htmls.push({html:page.text["*"],number});
    }
  }else if(sections.some(section=>seasonNumber(section.line,showTitle)!==null||seasonNumber(section.line)!==null)){
    for(const section of sections){
      const numberForSection=seasonNumber(section.line,showTitle)??seasonNumber(section.line);
      if(numberForSection===null) continue;
      const indexes=sectionsForSeason(sections,numberForSection,showTitle);
      for(const index of indexes){
        const result=await api<ParseResult>(wiki,{action:"parse",page:page.title??pageTitle,section:index,prop:"text",format:"json"});
        if(result.parse?.text?.["*"]) htmls.push({html:result.parse.text["*"],number:numberForSection});
      }
    }
  }else if(page.text?.["*"]) htmls.push({html:page.text["*"]});
  return htmls.flatMap(entry=>parseFandomContestantsFromHtml(entry.html,showTitle,pageUrl,entry.number));
}
function ensureFileTitle(title:string){return /^File:/i.test(title)?title:"File:"+title;}
function metadataText(info:ImageInfo,key:string){
  return textOf(info.extmetadata?.[key]?.value??"");
}
export function isReusableRealityImageLicense(license:string){
  const value=license.toLowerCase();
  if(!value||/non.?commercial|no.?derivatives|no.?derivs|\bnd\b|fair use|all rights reserved|copyrighted|unknown/.test(value))return false;
  return /\bcc0\b|public domain|creative commons attribution|\bcc by(?:-sa)?(?:\s|$)|\bcc-by(?:-sa)?(?:-?|\s|$)/i.test(value);
}
export type RealityImageSourceProvider = "wikipedia"|"wikimedia-commons";
export function isAllowedRealityImageProvider(value:unknown):value is RealityImageSourceProvider{
  return value==="wikipedia"||value==="wikimedia-commons";
}
export function realityWikipediaPageMatchesIdentity(pageTitle:string,expectedTitle:string,expectedQid?:string,actualQid?:string){
  if(expectedQid)return Boolean(actualQid)&&actualQid===expectedQid;
  return normalize(pageTitle)===normalize(expectedTitle);
}
function usableImage(info?:ImageInfo){
  if(!info||!/^image\/(?:jpeg|png|webp)$/i.test(info.mime??"")||(info.width??0)<120||(info.height??0)<120)return false;
  try{
    if(new URL(info.url??"").protocol!=="https:")return false;
    if(info.thumburl&&new URL(info.thumburl).protocol!=="https:")return false;
  }catch{return false;}
  return isReusableRealityImageLicense(metadataText(info,"LicenseShortName")||metadataText(info,"UsageTerms"));
}
type RealityImageAsset = {
  imageUrl:string;
  imageFileTitle:string;
  imageSourceProvider:RealityImageSourceProvider;
  imageSourceUrl:string;
  imageLicense:string;
  imageLicenseUrl:string;
  imageAttribution:string;
};
function imageAsset(provider:RealityImageSourceProvider,fileTitle:string,info:ImageInfo,sourceBase:string):RealityImageAsset|null{
  if(!usableImage(info))return null;
  const filePath="/wiki/File:"+encodeURIComponent(fileTitle.replace(/^File:/i,"").replace(/ /g,"_"));
  const descriptionUrl=info.descriptionurl??sourceBase+filePath;
  const actualProvider:RealityImageSourceProvider=descriptionUrl.includes("commons.wikimedia.org")?"wikimedia-commons":provider;
  return{
    imageUrl:info.thumburl??info.url??"",
    imageFileTitle:fileTitle,
    imageSourceProvider:actualProvider,
    imageSourceUrl:descriptionUrl,
    imageLicense:metadataText(info,"LicenseShortName")||metadataText(info,"UsageTerms"),
    imageLicenseUrl:metadataText(info,"LicenseUrl"),
    imageAttribution:metadataText(info,"Artist")||metadataText(info,"Credit")||metadataText(info,"Attribution"),
  };
}
function imagePayload(asset:RealityImageAsset|null|undefined){
  if(!asset)return{};
  return{
    imageSourceProvider:asset.imageSourceProvider,imageSourceUrl:asset.imageSourceUrl,
    imageFileTitle:asset.imageFileTitle,imageLicense:asset.imageLicense,
    imageLicenseUrl:asset.imageLicenseUrl,imageAttribution:asset.imageAttribution,
  };
}
async function mediaWikiRequest<T>(apiUrl:string,params:Record<string,string>):Promise<T>{
  const endpoint=new URL(apiUrl);
  for(const [key,value] of Object.entries(params))endpoint.searchParams.set(key,value);
  return request<T>(endpoint);
}
async function wikidataSitelinkTitle(qid:string,site:"itwiki"|"enwiki"){
  const entityId=qid.match(/^(?:wikidata:)?(Q\d+)$/i)?.[1];
  if(!entityId)return null;
  try{
    const result=await mediaWikiRequest<{entities?:Record<string,{sitelinks?:Record<string,{title?:string}>}>}>(
      "https://www.wikidata.org/w/api.php",
      {action:"wbgetentities",ids:entityId,props:"sitelinks",sitefilter:site,format:"json"},
    );
    return result.entities?.[entityId]?.sitelinks?.[site]?.title??null;
  }catch{return null;}
}
export function wikidataArtworkMatchesTitle(label:string,aliases:string[],expectedTitle:string){
  const expected=normalize(expectedTitle);
  return normalize(label)===expected||aliases.some(alias=>normalize(alias)===expected);
}
async function wikidataImageArtwork(title:string):Promise<RealityImageAsset|null>{
  for(const language of ["it","en"]){
    try{
      const search=await mediaWikiRequest<{search?:Array<{id:string;label:string;aliases?:string[]} >}>(
        "https://www.wikidata.org/w/api.php",
        {action:"wbsearchentities",search:title,language,uselang:language,limit:"10",format:"json"},
      );
      const exact=(search.search??[]).filter(item=>wikidataArtworkMatchesTitle(item.label,item.aliases??[],title));
      for(const candidate of exact){
        const result=await mediaWikiRequest<{
          entities?:Record<string,{
            claims?:Record<string,Array<{mainsnak?:{datavalue?:{value?:unknown}}}>>;
            labels?:Record<string,{value?:string}>;
            aliases?:Record<string,Array<{value?:string}>>;
          }>;
        }>("https://www.wikidata.org/w/api.php",{
          action:"wbgetentities",ids:candidate.id,props:"claims|labels|aliases",languages:"it|en",format:"json",
        });
        const entity=result.entities?.[candidate.id];
        const label=entity?.labels?.it?.value??entity?.labels?.en?.value??candidate.label;
        const aliases=[...(entity?.aliases?.it??[]),...(entity?.aliases?.en??[])].map(item=>item.value??"");
        if(!wikidataArtworkMatchesTitle(label,aliases,title))continue;
        const fileName=entity?.claims?.P18?.map(claim=>claim.mainsnak?.datavalue?.value).find((value):value is string=>typeof value==="string");
        if(!fileName)continue;
        const fileTitle=ensureFileTitle(fileName);
        const metadata=await mediaWikiRequest<ImageResult>("https://commons.wikimedia.org/w/api.php",{
          action:"query",titles:fileTitle,prop:"imageinfo",
          iiprop:"url|extmetadata|size|mime",iiurlwidth:"500",format:"json",
        });
        const info=Object.values(metadata.query?.pages??{})[0]?.imageinfo?.[0];
        const asset=info?imageAsset("wikimedia-commons",fileTitle,info,"https://commons.wikimedia.org"):null;
        if(asset)return asset;
      }
    }catch{/* Try the next Wikidata language or the direct Commons search. */}
  }
  return null;
}
async function wikipediaPageArtwork(title:string,canonicalPersonId?:string){
  const expectedQid=canonicalPersonId?.match(/^(?:wikidata:)?Q\d+$/i)?.[0].replace(/^wikidata:/i,"");
  const sites=[
    {site:"itwiki" as const,apiUrl:"https://it.wikipedia.org/w/api.php",baseUrl:"https://it.wikipedia.org"},
    {site:"enwiki" as const,apiUrl:"https://en.wikipedia.org/w/api.php",baseUrl:"https://en.wikipedia.org"},
  ];
  for(const site of sites){
    const candidateTitles=expectedQid
      ?[title,await wikidataSitelinkTitle(expectedQid,site.site)].filter((value,index,array):value is string=>Boolean(value)&&array.indexOf(value)===index)
      :[title];
    for(const candidateTitle of candidateTitles){
      try{
        const result=await mediaWikiRequest<ImageResult>(site.apiUrl,{
          action:"query",titles:candidateTitle,redirects:"1",prop:"pageimages|pageprops",
          piprop:"thumbnail",pilicense:"free",pithumbsize:"500",format:"json",
        });
        const page=Object.values(result.query?.pages??{})[0];
        if(!page?.title||!page.pageimage)continue;
        if(!realityWikipediaPageMatchesIdentity(page.title,title,expectedQid,page.pageprops?.wikibase_item))continue;
        const fileTitle=ensureFileTitle(page.pageimage);
        const metadata=await mediaWikiRequest<ImageResult>(site.apiUrl,{
          action:"query",titles:fileTitle,prop:"imageinfo",
          iiprop:"url|extmetadata|size|mime",iiurlwidth:"500",format:"json",
        });
        const info=Object.values(metadata.query?.pages??{})[0]?.imageinfo?.[0];
        const asset=info?imageAsset("wikipedia",fileTitle,info,site.baseUrl):null;
        if(asset)return asset;
      }catch{/* No exact free-licensed article image on this Wikipedia. */}
    }
  }
  return null;
}
async function commonsImageForTitle(title:string,canonicalPersonId?:string){
  const qid=canonicalPersonId?.match(/^(?:wikidata:)?(Q\d+)$/i)?.[1];
  const normalizedTitle=normalize(title);
  if(!qid&&!normalizedTitle)return null;
  try{
    const endpoint=new URL("https://commons.wikimedia.org/w/api.php");
    const search=qid?"filetype:bitmap haswbstatement:P180="+qid:'filetype:bitmap "'+title+'"';
    for(const [key,value] of Object.entries({
      action:"query",generator:"search",gsrsearch:search,
      gsrnamespace:"6",gsrlimit:"30",prop:"imageinfo",
      iiprop:"url|extmetadata|size|mime",iiurlwidth:"500",format:"json",
    }))endpoint.searchParams.set(key,value);
    const result=await request<ImageResult>(endpoint);
    const candidates=Object.values(result.query?.pages??{}).flatMap(page=>{
      const info=page.imageinfo?.[0];
      if(!page.title||!info||!usableImage(info))return[];
      const fileName=normalize(page.title.replace(/^File:/i,"").replace(/\.[^.]+$/,""));
      const description=normalize(metadataText(info,"ImageDescription")+" "+metadataText(info,"ObjectName"));
      const exact=Boolean(normalizedTitle)&&(fileName===normalizedTitle||fileName.includes(normalizedTitle)||description.includes(normalizedTitle));
      // Without a Wikidata identity, partial token overlap is not sufficient.
      if(!qid&&!exact)return[];
      const asset=imageAsset("wikimedia-commons",page.title,info,"https://commons.wikimedia.org");
      return asset?[{asset,score:(exact?100:0)+(fileName===normalizedTitle?50:0)}]:[];
    }).sort((a,b)=>b.score-a.score);
    return candidates[0]?.asset??null;
  }catch{return null;}
}
async function getVerifiedWikimediaArtwork(title:string,commonsSearchTitle=title){
  return await wikipediaPageArtwork(title)??await wikidataImageArtwork(title)??await commonsImageForTitle(commonsSearchTitle);
}
async function getRealityShowArtwork(wiki:FandomWiki,showTitle:string){
  const direct=await getVerifiedWikimediaArtwork(showTitle);
  if(direct)return direct;
  if(normalize(showTitle)!=="grande fratello vip")return null;
  // Fandom may supply season titles, but never image files or image URLs.
  const italianSeasons=await categoryMembers(wiki,"Category:Italy Seasons").catch(()=>[]);
  const candidates=realityArtworkSeasonCandidates(italianSeasons,showTitle);
  for(const candidate of candidates){
    const artwork=await getVerifiedWikimediaArtwork(candidate.title);
    if(artwork)return artwork;
  }
  return null;
}
async function attachWikimediaImages(people:Array<{
  title:string;sourcePageTitle:string;sourceUrl:string;seasonNumbers:number[];
  canonicalPersonId?:string;imageUrl?:string;imageFileTitle?:string;
  imageSourceProvider?:RealityImageSourceProvider;imageSourceUrl?:string;
  imageLicense?:string;imageLicenseUrl?:string;imageAttribution?:string;
}>){
  const assets=await mapWithConcurrency(people,4,async person=>{
    const wikipedia=await wikipediaPageArtwork(person.sourcePageTitle,person.canonicalPersonId);
    const asset=wikipedia??await commonsImageForTitle(person.title,person.canonicalPersonId);
    return{person,asset};
  });
  for(const {person,asset} of assets){
    if(!asset)continue;
    person.imageUrl=asset.imageUrl;
    person.imageSourceProvider=asset.imageSourceProvider;
    person.imageFileTitle=asset.imageFileTitle;
    person.imageSourceUrl=asset.imageSourceUrl;
    person.imageLicense=asset.imageLicense;
    person.imageLicenseUrl=asset.imageLicenseUrl;
    person.imageAttribution=asset.imageAttribution;
  }
}
function toItem(showTitle:string,wiki:FandomWiki,person:{title:string;sourcePageTitle:string;sourceUrl:string;seasonNumbers:number[];canonicalPersonId?:string;imageUrl?:string;imageFileTitle?:string;imageSourceProvider?:RealityImageSourceProvider;imageSourceUrl?:string;imageLicense?:string;imageLicenseUrl?:string;imageAttribution?:string}):CatalogEntity{
  return{
    id:"fandom-"+wiki.domain+"-"+normalize(person.canonicalPersonId??person.sourcePageTitle).replace(/\s+/g,"-"),
    title:person.title,
    subtitle:person.seasonNumbers.length?showTitle+" · "+person.seasonNumbers.map(n=>"S"+n).join(", "):showTitle,
    imageUrl:person.imageUrl,provider:"fandom",
    payload:{
      mediaType:"reality-contestant",showTitle,fandomDomain:wiki.domain,sourceProvider:"fandom",
      sourceUrl:person.sourceUrl,sourcePageTitle:person.sourcePageTitle,canonicalPersonId:person.canonicalPersonId,seasonNumbers:person.seasonNumbers,
      imageSourceProvider:person.imageSourceProvider,imageSourceUrl:person.imageSourceUrl,
      imageFileTitle:person.imageFileTitle,imageLicense:person.imageLicense,
      imageLicenseUrl:person.imageLicenseUrl,imageAttribution:person.imageAttribution,
    },
  };
}
export async function searchFandomReality(query:string,page=1){
  if(page>1)return{entities:[],hasMore:false,nextOffset:page+1};
  const showTitle=canonicalRealityTitle(query);
  if(showTitle.length<2)return{entities:[],hasMore:false,nextOffset:2};
  const wiki=await resolveWiki(showTitle);
  if(!wiki)return{entities:[],hasMore:false,nextOffset:2};
  const artwork=await getRealityShowArtwork(wiki,showTitle);
  return{
    entities:[{
      id:"fandom-show-"+wiki.domain+"-"+normalize(showTitle).replace(/\s+/g,"-"),
      title:showTitle,subtitle:"Reality TV · "+wiki.title,provider:"fandom",
      imageUrl:artwork?.imageUrl,
      payload:{mediaType:"reality-show",showTitle,fandomDomain:wiki.domain,fandomApiUrl:wiki.apiUrl,...imagePayload(artwork)},
    } as CatalogEntity],
    hasMore:false,nextOffset:2,
  };
}
export async function loadFandomRealitySeasons(payload:Record<string,unknown>){
  const domain=validDomain(payload.fandomDomain),showTitle=String(payload.showTitle??"").trim();
  if(!domain||!showTitle)throw new Error("Fandom reality selection is invalid");
  const wiki:FandomWiki={domain,apiUrl:"https://"+domain+"/api.php",title:showTitle,url:"https://"+domain};
  const seasonMap=new Map<number,string>();
  const pageQueries=[showTitle,showTitle+" season",showTitle+" contestants",showTitle+" cast"];
  const pageResults=await Promise.all(pageQueries.map(query=>searchPages(wiki,query).catch(()=>[])));
  for(const title of pageResults.flat()){
    const number=seasonNumber(title,showTitle);
    if(number&&!seasonMap.has(number))seasonMap.set(number,title);
  }
  const categoryQueries=[showTitle+" seasons",showTitle+" editions",showTitle+" stagioni",showTitle+" edizioni"];
  const categoryResults=await Promise.all(categoryQueries.map(query=>searchPages(wiki,query,"14").catch(()=>[])));
  const categories=new Set(categoryResults.flat());
  if(/^grande fratello(?: vip)?$/i.test(normalize(showTitle)))categories.add("Category:Italy Seasons");
  if(["isola dei famosi","l isola dei famosi"].includes(normalize(showTitle)))categories.add("Category:L'Isola dei Famosi Seasons");
  const members=await Promise.all([...categories].map(category=>categoryMembers(wiki,category).catch(()=>[])));
  for(const title of members.flat()){
    const number=seasonNumber(title,showTitle);
    if(number&&!seasonMap.has(number))seasonMap.set(number,title);
  }
  try{
    const parsed=await parsePage(wiki,showTitle);
    const mainTitle=parsed.parse?.title??showTitle;
    const anchors=parsed.parse?.text?.["*"]?.matchAll(/<a\b[^>]*href=(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>/gi)??[];
    for(const link of anchors){
      const linkedTitle=titleFromHref(link[1]??link[2]??link[3]??"");
      const number=seasonNumber(linkedTitle,showTitle);
      if(number&&!seasonMap.has(number))seasonMap.set(number,linkedTitle);
    }
    for(const section of parsed.parse?.sections??[]){
      const number=seasonNumber(section.line,showTitle)??seasonNumber(section.line);
      if(number&&!seasonMap.has(number))seasonMap.set(number,mainTitle);
    }
  }catch{/* Some franchises are indexed only by season/category pages. */}
  const entries=[...seasonMap.entries()].sort((a,b)=>a[0]-b[0]);
  return mapWithConcurrency(entries,4,async([number,pageTitle])=>{
    const searchTitle=pageTitle===showTitle?showTitle+" "+number:pageTitle;
    const artwork=await getVerifiedWikimediaArtwork(pageTitle===showTitle?searchTitle:pageTitle,searchTitle);
    return{
      id:domain+":season:"+number,title:showTitle+" · Stagione "+number,
      subtitle:pageTitle===showTitle?"Edizione nella pagina principale":pageTitle,
      provider:"fandom",imageUrl:artwork?.imageUrl,
      payload:{mediaType:"reality-season",showTitle,fandomDomain:domain,seasonNumber:number,seasonPageTitle:pageTitle,...imagePayload(artwork)},
    } as CatalogEntity;
  });
}
type FandomPerson = {
  title:string;sourcePageTitle:string;sourceUrl:string;seasonNumbers:number[];
  canonicalPersonId?:string;imageUrl?:string;imageFileTitle?:string;
  imageSourceProvider?:RealityImageSourceProvider;
  imageSourceUrl?:string;imageLicense?:string;imageLicenseUrl?:string;imageAttribution?:string;
};
async function canonicalizeFandomContestants(wiki:FandomWiki,people:FandomPerson[]){
  for(let index=0;index<people.length;index+=50){
    const batch=people.slice(index,index+50);
    try{
      const result=await api<{
        query?:{
          pages?:Record<string,{pageid?:number;title?:string;pageprops?:{wikibase_item?:string}}>;
          redirects?:Array<{from:string;to:string}>;
          normalized?:Array<{from:string;to:string}>;
        };
      }>(wiki,{
        action:"query",titles:batch.map(person=>person.sourcePageTitle).join("|"),
        redirects:"1",prop:"info|pageprops",format:"json",
      });
      const aliases=new Map<string,string>();
      for(const item of [...(result.query?.normalized??[]),...(result.query?.redirects??[])])aliases.set(normalize(item.from),item.to);
      const pages=Object.values(result.query?.pages??{});
      for(const person of batch){
        let resolved=person.sourcePageTitle;
        for(let hop=0;hop<5;hop++){
          const next=aliases.get(normalize(resolved));
          if(!next||normalize(next)===normalize(resolved))break;
          resolved=next;
        }
        const page=pages.find(item=>normalize(item.title??"")===normalize(resolved))
          ??pages.find(item=>normalize(item.title??"")===normalize(person.sourcePageTitle));
        if(!page?.title)continue;
        const oldTitle=person.title;
        person.sourcePageTitle=page.title;
        person.sourceUrl=wiki.url+"/wiki/"+encodeURIComponent(page.title.replace(/ /g,"_"));
        if(normalize(oldTitle)!==normalize(page.title)||oldTitle.split(/\s+/).length<page.title.split(/\s+/).length)person.title=page.title;
        person.canonicalPersonId=page.pageprops?.wikibase_item
          ?"wikidata:"+page.pageprops.wikibase_item
          :page.pageid?"pageid:"+page.pageid:"page:"+normalize(page.title);
      }
    }catch{/* Preserve the source page identity if canonical metadata is unavailable. */}
  }
  return people;
}
export function mergeFandomContestants(people:FandomPerson[]){
  const merged=new Map<string,FandomPerson>();
  const score=(value:string)=>value.trim().split(/\s+/).filter(Boolean).length*100+value.length;
  for(const person of people){
    const key=person.canonicalPersonId??normalize(person.sourcePageTitle);
    const previous=merged.get(key);
    if(!previous){merged.set(key,{...person,seasonNumbers:[...new Set(person.seasonNumbers)]});continue;}
    previous.seasonNumbers=[...new Set([...previous.seasonNumbers,...person.seasonNumbers])].sort((a,b)=>a-b);
    if(score(person.title)>score(previous.title)){
      previous.title=person.title;previous.sourcePageTitle=person.sourcePageTitle;previous.sourceUrl=person.sourceUrl;
    }
    if(!previous.imageUrl&&person.imageUrl){
      previous.imageUrl=person.imageUrl;previous.imageFileTitle=person.imageFileTitle;
      previous.imageSourceProvider=person.imageSourceProvider;previous.imageSourceUrl=person.imageSourceUrl;
      previous.imageLicense=person.imageLicense;previous.imageLicenseUrl=person.imageLicenseUrl;
      previous.imageAttribution=person.imageAttribution;
    }
  }
  return [...merged.values()];
}
export async function loadFandomRealityCast(payload:Record<string,unknown>,season?:number){
  const domain=validDomain(payload.fandomDomain),showTitle=String(payload.showTitle??"").trim();
  if(!domain||!showTitle)throw new Error("Fandom reality selection is invalid");
  if(season!==undefined&&(!Number.isSafeInteger(season)||season<1||season>100))throw new Error("Invalid reality season number");
  const wiki:FandomWiki={domain,apiUrl:"https://"+domain+"/api.php",title:showTitle,url:"https://"+domain};
  const pages:Array<{number:number;title:string}>=[];
  if(season!==undefined){
    const selected=String(payload.seasonPageTitle??"");
    if(!selected)return[];
    if(selected!==showTitle&&seasonNumber(selected,showTitle)!==season)return[];
    pages.push({number:season,title:selected});
  }else{
    const seasons=await loadFandomRealitySeasons(payload);
    for(const item of seasons){
      const data=item.payload as Record<string,unknown>;
      pages.push({number:Number(data.seasonNumber),title:String(data.seasonPageTitle??"")});
    }
  }
  const collectedGroups=await mapWithConcurrency(pages,4,async page=>{
    if(!page.title)return [];
    try{return await pagePeople(wiki,page.title,showTitle,page.number);}
    catch{return [];}
  });
  const collected=collectedGroups.flat() as FandomPerson[];
  const canonical=await canonicalizeFandomContestants(wiki,collected);
  const people=mergeFandomContestants(canonical);
  await attachWikimediaImages(people);
  return people.map(person=>toItem(showTitle,wiki,person));
}
