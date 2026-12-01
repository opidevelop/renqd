import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";

export async function GET(request:Request){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:"Autenticazione richiesta."},{status:401});
 const {data:profile}=await db.from("profiles").select("status").eq("id",user.id).maybeSingle();
 if(profile?.status!=="APPROVED")return NextResponse.json({error:"Account non autorizzato."},{status:403});
 const term=new URL(request.url).searchParams.get("term")?.trim()??"";
 if(term.length<2||term.length>120)return NextResponse.json({error:"Inserisci un termine di ricerca valido."},{status:400});
 const endpoint=new URL("https://itunes.apple.com/search");
 endpoint.searchParams.set("term",term);
 endpoint.searchParams.set("entity","song");
 endpoint.searchParams.set("limit","20");
 endpoint.searchParams.set("country","IT");
 try{
  const response=await fetch(endpoint,{headers:{Accept:"application/json"},next:{revalidate:3600}});
  if(!response.ok)return NextResponse.json({error:"Il catalogo iTunes non è momentaneamente disponibile."},{status:502});
  const payload=await response.json() as {results?:Array<{trackId?:number;trackName?:string;artistName?:string;previewUrl?:string;artworkUrl100?:string;trackViewUrl?:string}>};
  const results=(payload.results??[]).filter(track=>track.trackId&&track.trackName&&track.artistName&&track.previewUrl&&track.trackViewUrl).map(track=>({
   trackId:String(track.trackId),
   title:track.trackName!,
   artist:track.artistName!,
   previewUrl:track.previewUrl!,
   artworkUrl:track.artworkUrl100?.replace(/100x100bb\./,"600x600bb.")??null,
   trackUrl:track.trackViewUrl!,
  }));
  return NextResponse.json({results});
 }catch{
  return NextResponse.json({error:"Ricerca iTunes non riuscita. Riprova tra poco."},{status:502});
 }
}
