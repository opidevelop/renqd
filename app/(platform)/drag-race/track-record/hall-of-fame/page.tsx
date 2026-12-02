import Link from "next/link";
import {ArrowLeft} from "lucide-react";
import {createClient} from "@/lib/supabase/server";
import {FranchiseBanner} from "@/components/franchise-banner";
export const dynamic="force-dynamic";
type Winner={id:string;name:string;imageUrl:string|null;franchiseCode:string;seasonNumber:number|null;year:number|null;seasonTitle:string;recordId:string};
export default async function TrackRecordHallOfFamePage(){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)return null;
 const [{data:records},{data:franchises},{data:queens}]=await Promise.all([
  db.from("drag_race_track_records").select("id,title,visibility,updated_at,record_data").eq("owner_id",user.id).is("deleted_at",null).order("updated_at",{ascending:false}),
  db.from("drag_race_franchises").select("code,name"),
  db.from("drag_race_queens").select("id,image_url").range(0,4999)
 ]);
 const franchiseNames=Object.fromEntries((franchises??[]).map(item=>[item.code,item.name]));
 const queenImages=new Map((queens??[]).map(item=>[item.id,item.image_url]));
 const winners:Winner[]=[];const seenSeasons=new Set<string>();
 for(const record of records??[]){const seasonData=record.record_data as {franchise_code?:string;season_number?:number};const key=String(seasonData.franchise_code??"CUSTOM")+":"+String(seasonData.season_number??record.id);if(seenSeasons.has(key))continue;seenSeasons.add(key);
  const data=record.record_data as {franchise_code?:string;season_number?:number;year?:number;queens?:Array<{id?:string;name:string;image_url?:string|null;winner?:boolean}>};
  for(const queen of data.queens??[]){
   if(!queen.winner)continue;
   const catalogImage=queen.id?queenImages.get(queen.id):null;
   winners.push({id:record.id+":"+(queen.id??queen.name)+":"+String(data.season_number??"custom"),name:queen.name,imageUrl:queen.image_url??catalogImage??(queen.id?"/api/drag-race/queen-image?id="+encodeURIComponent(queen.id):null),franchiseCode:data.franchise_code??"CUSTOM",seasonNumber:data.season_number??null,year:data.year??null,seasonTitle:record.title,recordId:record.id});
  }
 }
 winners.sort((a,b)=>(franchiseNames[a.franchiseCode]??a.franchiseCode).localeCompare(franchiseNames[b.franchiseCode]??b.franchiseCode)||((a.seasonNumber??9999)-(b.seasonNumber??9999))||a.seasonTitle.localeCompare(b.seasonTitle)||a.name.localeCompare(b.name));
 const groups=new Map<string,Winner[]>();
 for(const winner of winners){const group=groups.get(winner.franchiseCode)??[];group.push(winner);groups.set(winner.franchiseCode,group);}
 return <main className="drag-race-page drag-track-hof-page">
  <Link className="drag-back" href="/drag-race/track-record"><ArrowLeft size={16}/> Track Record</Link>
  <FranchiseBanner bannerId="drag-track-hall-of-fame" theme="drag" background="/images/banners/drag-race/dragrace_3.webp" title={<>Hall of <em>Fame.</em></>} description="Ogni corona conquistata. Ogni stagione. Ogni franchise." characters={[{src:"/images/banners/drag-race/queens/5608fc10b66cc4232aaf66b305138f75c2-chat-room-monet-x-change-silo.webp",alt:"Queen Drag Race"},{src:"/images/banners/drag-race/queens/joeyjay.webp",alt:"Queen Drag Race"}]}/>
  {groups.size?Array.from(groups.entries()).map(([code,entries])=><section className="drag-track-section drag-track-hof-franchise" key={code}>
   <div className="drag-track-section-head"><div><span>FRANCHISE</span><h2>{franchiseNames[code]??code}</h2></div><span className="drag-track-hof-count">{entries.length} {entries.length===1?"vittoria":"vittorie"}</span></div>
   <div className="drag-track-hof-full-grid">{entries.map(entry=><Link className="drag-track-hof-full-card" href={"/drag-race/track-record/"+entry.recordId} key={entry.id}>
    <div className="drag-track-hof-full-image">{entry.imageUrl?<img src={entry.imageUrl} alt={entry.name} loading="lazy"/>:<span>{entry.name.slice(0,1)}</span>}<span className="drag-track-hof-crown">♛</span></div>
    <div className="drag-track-hof-full-copy"><strong>{entry.name}</strong><span>{entry.seasonTitle}</span><small>{entry.seasonNumber!==null?"Season "+entry.seasonNumber:"Stagione custom"}{entry.year?" · "+entry.year:""}</small></div>
   </Link>)}</div>
  </section>):<div className="drag-track-empty"><strong>La Hall of Fame è ancora vuota.</strong><p>Le vincitrici appariranno qui quando saranno contrassegnate nelle Track Record personali.</p></div>}
 </main>;
}
