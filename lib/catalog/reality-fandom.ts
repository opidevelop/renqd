import type { CatalogEntity } from "@/lib/catalog/types";

type FandomWiki = { domain: string; apiUrl: string; title: string; url: string };
type SearchResult = { title: string; snippet?: string };
type ParseResult = { parse?: { title?: string; text?: { "*": string }; sections?: Array<{ index: string; line: string; level?: number }> } };
type ImagePage = { title?: string; pageimage?: string; thumbnail?: { source?: string }; original?: { source?: string } };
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
async function resolveWiki(showTitle: string): Promise<FandomWiki | null> {
  const configured = process.env.FANDOM_REALITY_WIKIS;
  if(configured) {
    try {
      const map=JSON.parse(configured) as Record<string, string>;
      const key=normalize(showTitle);
      const entry=Object.entries(map).find(([name])=>normalize(name)===key);
      if(entry) {
        const domain=validDomain(entry[1]);
        if(domain) return {domain,apiUrl:"https://"+domain+"/api.php",title:showTitle,url:"https://"+domain};
      }
    } catch { /* Invalid optional configuration is ignored; discovery continues. */ }
  }
  const normalizedInput=normalize(showTitle);
  const curated:Array<{pattern:RegExp;domain:string;name:string}>=[
    {pattern:/grande fratello vip/,domain:"bigbrother.fandom.com",name:"Big Brother Wiki"},
    {pattern:/isola dei famosi/,domain:"survivor.fandom.com",name:"Survivor Wiki"},
    {pattern:/the traitors/,domain:"thetraitors.fandom.com",name:"The Traitors Wiki"},
  ];
  const curatedMatch=curated.find(entry=>entry.pattern.test(normalizedInput));
  if(curatedMatch) return {domain:curatedMatch.domain,apiUrl:"https://"+curatedMatch.domain+"/api.php",title:curatedMatch.name,url:"https://"+curatedMatch.domain};
  const normalized=normalize(showTitle);
  const aliases:string[]=[showTitle];
  const withoutCountry=showTitle.replace(/\b(italia|italian|uk|usa|us|brasil|brasile|francia|france|espana|spagna)\b/ig," ").replace(/\s+/g," ").trim();
  if(withoutCountry&&normalize(withoutCountry)!==normalized) aliases.push(withoutCountry);
  if(/grande fratello/i.test(showTitle)) aliases.push("Big Brother");
  if(/isola dei famosi/i.test(showTitle)) aliases.push("Survivor");
  if(/the traitors/i.test(showTitle)) aliases.push("The Traitors");
  const candidates:Array<{domain:string;name:string;score:number}>=[];
  for(const query of [...new Set(aliases)]){
    try{
      const url=new URL(COMMUNITY_API);url.searchParams.set("query",query);url.searchParams.set("limit","20");
      const data=await request<{items?:Array<Record<string,unknown>>;wikis?:Array<Record<string,unknown>>}>(url);
      for(const item of data.items??data.wikis??[]){
        const domain=validDomain(item.domain??item.url??item.wiki_url);
        const name=String(item.name??item.title??item.site_name??"");
        if(!domain||!name) continue;
        const wikiName=normalize(name);
        const tokens=normalize(query).split(" ").filter(word=>word.length>2);
        const overlap=tokens.filter(word=>wikiName.includes(word)).length;
        const score=(wikiName===normalize(query)?100:0)+(wikiName.includes(normalize(query))||normalize(query).includes(wikiName)?40:0)+(tokens.length?Math.round(60*overlap/tokens.length):0);
        if(score>=35) candidates.push({domain,name,score});
      }
    }catch{/* Try alternate show-name forms and configured mappings. */}
  }
  candidates.sort((a,b)=>b.score-a.score);
  const winner=candidates[0];
  return winner?{domain:winner.domain,apiUrl:"https://"+winner.domain+"/api.php",title:winner.name,url:"https://"+winner.domain}:null;
}
async function api<T>(wiki:FandomWiki,params:Record<string,string>):Promise<T>{
  const url=new URL(wiki.apiUrl); for(const [key,value] of Object.entries(params)) url.searchParams.set(key,value);
  return request<T>(url);
}
async function searchPages(wiki:FandomWiki,query:string):Promise<string[]>{
  const result=await api<{query?:{search?:SearchResult[]}}>(wiki,{action:"query",list:"search",srsearch:query,srnamespace:"0",srlimit:"50",format:"json"});
  return (result.query?.search??[]).map(item=>item.title);
}
function seasonNumber(value:string,showTitle?:string):number|null{
  const normalized=normalize(value);
  const explicit=normalized.match(/(?:stagione|edizione|season)\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:edizione|stagione|season)\b/);
  if(explicit) return Number(explicit[1]??explicit[2]);
  for(const [word,number] of Object.entries(ORDINALS)) if(new RegExp("\\b"+word+"\\s+(?:edizione|stagione|season)\\b|\\b(?:edizione|stagione|season)\\s+"+word+"\\b").test(normalized)) return number;
  const base=showTitle?normalize(showTitle):"";
  if(base&&normalized.startsWith(base+" ")){
    const suffix=normalized.slice(base.length).trim();
    if(/^\d{1,2}$/.test(suffix)) return Number(suffix);
  }
  return null;
}
export function extractFandomSeasonNumber(value:string,showTitle?:string){return seasonNumber(value,showTitle);}

function sectionsForSeason(sections:NonNullable<ParseResult["parse"]>["sections"],number:number){
  const list=sections??[];
  const indexes=list.filter(section=>seasonNumber(section.line)===number);
  const selected=new Set<string>();
  for(const item of indexes){
    const position=list.findIndex(section=>section.index===item.index);
    selected.add(item.index);
    for(const child of list.slice(position+1)){
      if(typeof item.level==="number"&&typeof child.level==="number"&&child.level<=item.level) break;
      selected.add(child.index);
    }
  }
  return [...selected];
}
export function parseFandomContestantsFromHtml(html:string,showTitle:string,sourceUrl:string,number?:number){
  const people:Array<{title:string;sourcePageTitle:string;sourceUrl:string;seasonNumbers:number[]}>=[];
  const excluded=/^(ruolo|traditore|traditrice|leale|leali|faithful|traitor|stato|esito|posizione|classifica|percentuale|covid|eliminato|vincitore|concorrenti|partecipanti|cast|nome|profession|host|conduttore|conduttrice)$/i;
  const add=(href:string,label:string)=>{
    const pageTitle=titleFromHref(href); const clean=textOf(label);
    if(!pageTitle||!clean||excluded.test(normalize(pageTitle))||excluded.test(normalize(clean))) return;
    if(/^(file|category|special|template):/i.test(pageTitle)||/\d{1,4}%|\b20\d{2}\b|covid/i.test(clean)) return;
    if(!/^[\p{L}][\p{L}\p{M}'’ .-]{1,88}$/u.test(clean)) return;
    people.push({title:clean,sourcePageTitle:pageTitle,sourceUrl,seasonNumbers:number?[number]:[]});
  };
  for(const table of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)){
    const rows=[...(table[1]??"").matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
    for(const row of rows){
      const cells=[...(row[1]??"").matchAll(/<(?:td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/gi)].map(match=>match[1]??"");
      if(cells.length<1) continue;
      const candidates=cells.slice(0,3).flatMap(cell=>[...cell.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)].map(a=>({href:a[1]??"",label:a[2]??""})));
      const person=candidates.find(item=>!excluded.test(normalize(textOf(item.label)))&&!/^(file|category|special):/i.test(titleFromHref(item.href)));
      if(person) add(person.href,person.label);
    }
  }
  for(const list of html.matchAll(/<(?:ul|ol)\b[^>]*>([\s\S]*?)<\/(?:ul|ol)>/gi)){
    for(const entry of (list[1]??"").matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)){
      const a=(entry[1]??"").match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
      if(a) add(a[1]??"",a[2]??"");
    }
  }
  const unique=new Map<string,typeof people[number]>();
  for(const person of people){const key=normalize(person.sourcePageTitle);if(!unique.has(key))unique.set(key,person);}
  return [...unique.values()];
}
async function parsePage(wiki:FandomWiki,title:string):Promise<ParseResult>{
  return api<ParseResult>(wiki,{action:"parse",page:title,prop:"text|sections",format:"json"});
}
async function pagePeople(wiki:FandomWiki,pageTitle:string,showTitle:string,number?:number){
  const parsed=await parsePage(wiki,pageTitle); const page=parsed.parse; if(!page)return [];
  const pageUrl=wiki.url+"/wiki/"+encodeURIComponent((page.title??pageTitle).replace(/ /g,"_"));
  const sections=page.sections??[]; const htmls:Array<{html:string;number?:number}>=[];
  if(number!==undefined){
    const selected=sectionsForSeason(sections,number);
    if(selected.length){
      for(const index of selected){
        const result=await api<ParseResult>(wiki,{action:"parse",page:page.title??pageTitle,section:index,prop:"text",format:"json"});
        if(result.parse?.text?.["*"]) htmls.push({html:result.parse.text["*"],number});
      }
    }else if(seasonNumber(page.title??pageTitle,showTitle)===number&&page.text?.["*"]) htmls.push({html:page.text["*"],number});
  }else if(sections.some(section=>seasonNumber(section.line)!==null)){
    for(const section of sections){
      const numberForSection=seasonNumber(section.line);
      if(numberForSection===null) continue;
      const indexes=sectionsForSeason(sections,numberForSection);
      for(const index of indexes){
        const result=await api<ParseResult>(wiki,{action:"parse",page:page.title??pageTitle,section:index,prop:"text",format:"json"});
        if(result.parse?.text?.["*"]) htmls.push({html:result.parse.text["*"],number:numberForSection});
      }
    }
  }else if(page.text?.["*"]) htmls.push({html:page.text["*"]});
  return htmls.flatMap(entry=>parseFandomContestantsFromHtml(entry.html,showTitle,pageUrl,entry.number));
}
async function attachFandomImages(wiki:FandomWiki,people:Array<{title:string;sourcePageTitle:string;sourceUrl:string;seasonNumbers:number[];imageUrl?:string;imageFileTitle?:string;imageSourceProvider?:"fandom"|"wikipedia";imageSourceUrl?:string}>){
  for(const person of people){
    try{
      const data=await api<ImageResult>(wiki,{action:"query",titles:person.sourcePageTitle,prop:"pageimages",piprop:"thumbnail|original",pithumbsize:"500",format:"json"});
      const page=Object.values(data.query?.pages??{})[0];
      let imageUrl=page?.thumbnail?.source??page?.original?.source;
      let imageFileTitle=page?.pageimage;
      if(!imageUrl){
        const files=await api<{query?:{pages?:Record<string,{images?:Array<{title:string}>}>}}>(wiki,{action:"query",titles:person.sourcePageTitle,prop:"images",imlimit:"50",format:"json"});
        const candidates=Object.values(files.query?.pages??{}).flatMap(item=>item.images??[]).filter(file=>/\.(?:jpg|jpeg|png|webp)$/i.test(file.title));
        const preferred=candidates.find(file=>normalize(file.title).includes(normalize(person.sourcePageTitle)))??candidates[0];
        if(preferred){
          imageFileTitle=preferred.title;
          const info=await api<{query?:{pages?:Record<string,{imageinfo?:Array<{url?:string;thumburl?:string}>}>}}>(wiki,{action:"query",titles:preferred.title,prop:"imageinfo",iiprop:"url",iiurlwidth:"500",format:"json"});
          const file=Object.values(info.query?.pages??{})[0]?.imageinfo?.[0];
          imageUrl=file?.thumburl??file?.url;
        }
      }
      if(imageUrl) {
        person.imageUrl=imageUrl;
        person.imageSourceProvider="fandom";
        person.imageFileTitle=imageFileTitle;
        person.imageSourceUrl=imageFileTitle?wiki.url+"/wiki/File:"+encodeURIComponent(imageFileTitle.replace(/^File:/i,"").replace(/ /g,"_")):person.sourceUrl;
      }
    }catch{/* Images are optional; try the exact Wikipedia biography below. */}
    if(!person.imageUrl){
      try{
        const fallbackUrl=new URL("https://it.wikipedia.org/w/api.php");
        for(const [key,value] of Object.entries({action:"query",titles:person.sourcePageTitle,prop:"pageimages",piprop:"thumbnail",pithumbsize:"500",format:"json"})) fallbackUrl.searchParams.set(key,value);
        const fallback=await request<{query?:{pages?:Record<string,{title?:string;thumbnail?:{source?:string}}>}}>(fallbackUrl);
        const page=Object.values(fallback.query?.pages??{})[0];
        if(page?.title&&normalize(page.title)===normalize(person.sourcePageTitle)&&page.thumbnail?.source){
          person.imageUrl=page.thumbnail.source;
          person.imageSourceProvider="wikipedia";
          person.imageSourceUrl="https://it.wikipedia.org/wiki/"+encodeURIComponent(page.title.replace(/ /g,"_"));
        }
      }catch{/* Leave the Renqd placeholder when no exact portrait exists. */}
    }
  }
}
function toItem(showTitle:string,wiki:FandomWiki,person:{title:string;sourcePageTitle:string;sourceUrl:string;seasonNumbers:number[];imageUrl?:string;imageFileTitle?:string;imageSourceProvider?:"fandom"|"wikipedia";imageSourceUrl?:string}):CatalogEntity{
  return {id:"fandom-"+normalize(showTitle).replace(/\s+/g,"-")+"-"+normalize(person.sourcePageTitle).replace(/\s+/g,"-"),title:person.title,subtitle:person.seasonNumbers.length?showTitle+" · "+person.seasonNumbers.map(n=>"S"+n).join(", "):showTitle,imageUrl:person.imageUrl,provider:"tmdb",payload:{mediaType:"reality-contestant",showTitle,fandomDomain:wiki.domain,sourceProvider:"fandom",sourceUrl:person.sourceUrl,sourcePageTitle:person.sourcePageTitle,imageSourceProvider:person.imageSourceProvider,imageSourceUrl:person.imageSourceUrl,seasonNumbers:person.seasonNumbers}};
}
export async function searchFandomReality(query:string,page=1){
  const wiki=await resolveWiki(query);
  if(!wiki) return {entities:[],hasMore:false,nextOffset:page+1};
  const cleanQuery=query.replace(/\s+(?:it|gb|us|uk|au|ca|nz|ie|nl|de|fr|es|br|pt|pl|se|no|dk|fi|be|gr|tr|ua)\s*$/i,"").trim();
  const searchTerms=/\bisola dei famosi\b/i.test(cleanQuery)
    ? [cleanQuery,"L'Isola dei Famosi","Isola dei Famosi"]
    : /\bthe traitors\b/i.test(cleanQuery)
      ? ["The Traitors Italia","The Traitors Italia Season 1","The Traitors (Italy)","The Traitors Italy","The Traitors",cleanQuery]
      : [cleanQuery,query];
  const found=await Promise.all([...new Set(searchTerms)].map(term=>searchPages(wiki,term).catch(()=>[])));
  const titles=[...new Set(found.flat())];
  const exact=titles.filter(title=>normalize(title)===normalize(cleanQuery));
  const wantsItaly=/\\s+it\\s*$/i.test(query);
  const regional=titles.filter(title=>wantsItaly&&/\\b(?:italy|italia)\\b/i.test(title));
  const ordered=[...exact,...regional.filter(title=>!exact.includes(title)),...titles.filter(title=>!exact.includes(title)&&!regional.includes(title))];
  const showTitles=ordered.slice((page-1)*20,page*20);
  const entities=showTitles.map(title=>({id:"fandom-show-"+wiki.domain+"-"+normalize(title).replace(/\s+/g,"-"),title,subtitle:"Reality TV · Fandom",provider:"tmdb",payload:{mediaType:"reality-show",showTitle:title,fandomDomain:wiki.domain,fandomApiUrl:wiki.apiUrl}} as CatalogEntity));
  return {entities,hasMore:titles.length>page*20,nextOffset:page+1};
}
export async function loadFandomRealitySeasons(payload:Record<string,unknown>){
  const domain=validDomain(payload.fandomDomain); const showTitle=String(payload.showTitle??"");
  if(!domain||!showTitle) throw new Error("Fandom reality selection is invalid");
  const wiki:FandomWiki={domain,apiUrl:"https://"+domain+"/api.php",title:showTitle,url:"https://"+domain};
  const queries=[showTitle+" editions",showTitle+" seasons",showTitle+" edizioni",showTitle+" stagioni",showTitle];
  const titles=new Set<string>([showTitle]);
  for(const query of queries){try{for(const title of await searchPages(wiki,query))titles.add(title);}catch{/* Continue with other query forms. */}}
  const seasonMap=new Map<number,string>();
  for(const title of titles){const number=seasonNumber(title,showTitle);if(number)seasonMap.set(number,title);}
  try{
    const parsed=await parsePage(wiki,showTitle);
    for(const section of parsed.parse?.sections??[]){
      const number=seasonNumber(section.line);
      if(number&&!seasonMap.has(number)) seasonMap.set(number,showTitle);
    }
  }catch{/* Dedicated edition pages remain usable. */}
  return [...seasonMap.entries()].sort((a,b)=>a[0]-b[0]).map(([number,pageTitle])=>({id:domain+":season:"+number,title:showTitle+" · Stagione "+number,subtitle:pageTitle===showTitle?"Edizione nella pagina principale":pageTitle,provider:"tmdb",payload:{mediaType:"reality-season",showTitle,fandomDomain:domain,seasonNumber:number,seasonPageTitle:pageTitle}} as CatalogEntity));
}
export async function loadFandomRealityCast(payload:Record<string,unknown>,season?:number){
  const domain=validDomain(payload.fandomDomain); const showTitle=String(payload.showTitle??"");
  if(!domain||!showTitle) throw new Error("Fandom reality selection is invalid");
  const wiki:FandomWiki={domain,apiUrl:"https://"+domain+"/api.php",title:showTitle,url:"https://"+domain};
  const pages=new Set<string>();
  if(season!==undefined){
    const selected=String(payload.seasonPageTitle??"");
    if(selected) pages.add(selected);
    pages.add(showTitle);
    for(const title of [showTitle+" "+season,showTitle+" "+season+" edizione",showTitle+" ("+season+"ª edizione)"]){
      try{for(const found of await searchPages(wiki,title)) if(seasonNumber(found)===season) pages.add(found);}catch{/* Keep known pages. */}
    }
  }else{
    for(const item of await loadFandomRealitySeasons(payload)) pages.add(String((item.payload as Record<string,unknown> | undefined)?.seasonPageTitle??showTitle));
    pages.add(showTitle);
  }
  const collected:Array<{title:string;sourcePageTitle:string;sourceUrl:string;seasonNumbers:number[];imageUrl?:string}>=[];
  for(const page of pages){
    const pageNumber=seasonNumber(page,showTitle);
    const people=await pagePeople(wiki,page,showTitle,season!==undefined?season:pageNumber??undefined);
    collected.push(...people);
  }
  const merged=new Map<string,typeof collected[number]>();
  for(const person of collected){
    const key=normalize(person.sourcePageTitle);const previous=merged.get(key);
    if(previous){previous.seasonNumbers=[...new Set([...previous.seasonNumbers,...person.seasonNumbers])].sort((a,b)=>a-b);}
    else merged.set(key,{...person});
  }
  const result=[...merged.values()];
  await attachFandomImages(wiki,result);
  return result.map(person=>toItem(showTitle,wiki,person));
}
