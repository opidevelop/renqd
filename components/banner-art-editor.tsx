"use client";
import {createContext,useCallback,useContext,useEffect,useRef,useState} from "react";
import type {CSSProperties,ReactNode} from "react";
import {createPortal} from "react-dom";
import {createClient} from "@/lib/supabase/client";
import {Pencil,ImagePlus,RotateCcw,Check,X,LoaderCircle} from "lucide-react";
type Override={src?:string;x?:number;y?:number;zoom?:number};
type Settings=Record<string,Record<string,Override>>;
type Ctx={owner:boolean;settings:Settings;previews:Settings;setPreview:(id:string,slot:number,value:Override|null)=>void;save:(id:string,slot:number,value:Override|null)=>Promise<void>};
const C=createContext<Ctx|null>(null);
export function BannerArtProvider({children,isOwner}:{children:ReactNode;isOwner:boolean}){
 const [settings,setSettings]=useState<Settings>({});
 const [previews,setPreviews]=useState<Settings>({});
 const setPreview=useCallback((id:string,slot:number,value:Override|null)=>{setPreviews(current=>{const next:Settings={...current,[id]:{...(current[id]||{})}};if(value)next[id][String(slot)]=value;else{delete next[id][String(slot)];if(!Object.keys(next[id]).length)delete next[id];}return next;});},[]);
 useEffect(()=>{let live=true;fetch("/api/site-banner-art",{cache:"no-store"}).then(r=>r.json()).then(v=>{if(live&&v.settings)setSettings(v.settings);}).catch(()=>{});return()=>{live=false;};},[]);
 const save=useCallback(async(id:string,slot:number,value:Override|null)=>{const next:Settings={...settings,[id]:{...(settings[id]||{})}};if(value)next[id][String(slot)]=value;else{delete next[id][String(slot)];if(!Object.keys(next[id]).length)delete next[id];}const r=await fetch("/api/site-banner-art",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({settings:next})});const result=await r.json();if(!r.ok)throw new Error(result.error||"Salvataggio non riuscito.");setSettings(next);},[settings]);
 return <C.Provider value={{owner:isOwner,settings,previews,setPreview,save}}>{children}</C.Provider>;
}
export function BannerArtImage({bannerId,slot,src,alt="",className}:{bannerId:string;slot:number;src:string;alt?:string;className:string}){
 const ctx=useContext(C),saved=ctx?.settings[bannerId]?.[String(slot)],preview=ctx?.previews[bannerId]?.[String(slot)],current=preview??saved,home=bannerId.startsWith("home-"),base=home?1:1.08,zoom=current?.zoom??base;
 const style={"--rq-art-x":(current?.x??0)+"%","--rq-art-y":(current?.y??0)+"%","--rq-art-zoom":String(zoom),"--rq-art-hover-zoom":String(Math.min(3,zoom*1.07))} as CSSProperties;
 const [open,setOpen]=useState(false),[draft,setDraft]=useState<Override>({}),[url,setUrl]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const file=useRef<HTMLInputElement>(null);
 function begin(){const initial={src:saved?.src??src,x:saved?.x??0,y:saved?.y??0,zoom:saved?.zoom??base};setDraft(initial);ctx?.setPreview(bannerId,slot,initial);setError("");setUrl("");setOpen(true);}
 function updateDraft(patch:Partial<Override>){const next={...draft,...patch};setDraft(next);ctx?.setPreview(bannerId,slot,next);}
 function cancel(){ctx?.setPreview(bannerId,slot,null);setOpen(false);}
 async function upload(f?:File){if(!f)return;if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>8*1024*1024){setError("Usa JPG, PNG o WebP fino a 8 MB.");return;}setBusy(true);try{const db=createClient(),auth=await db.auth.getUser();if(!auth.data.user)throw new Error("Sessione non valida.");const ext=f.type==="image/jpeg"?"jpg":f.type==="image/png"?"png":"webp",path=auth.data.user.id+"/"+bannerId+"/"+slot+"/"+crypto.randomUUID()+"."+ext;const up=await db.storage.from("banner-artwork").upload(path,f,{contentType:f.type,cacheControl:"31536000"});if(up.error)throw up.error;updateDraft({src:db.storage.from("banner-artwork").getPublicUrl(path).data.publicUrl});setError("");}catch(e){setError(e instanceof Error?e.message:"Upload non riuscito.");}finally{setBusy(false);if(file.current)file.current.value="";}}
 async function persist(value:Override|null){if(!ctx)return;setBusy(true);try{await ctx.save(bannerId,slot,value);ctx.setPreview(bannerId,slot,null);setOpen(false);}catch(e){setError(e instanceof Error?e.message:"Salvataggio non riuscito.");}finally{setBusy(false);}}
 const modal=open&&typeof document!=="undefined"?createPortal(<div className="rq-art-editor-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)cancel();}}><section className="rq-art-editor" role="dialog" aria-modal="true" aria-labelledby="rq-art-title">
 <header><div><small>RENQD · ART DIRECTION</small><h2 id="rq-art-title">Modifica artwork</h2><p>{bannerId.replaceAll("-"," ")} · elemento {slot}</p></div><button type="button" onClick={cancel} aria-label="Chiudi"><X size={17}/></button></header>
 <div className="rq-art-editor-preview"><img src={draft.src||src} alt="" style={{transform:"translate("+(draft.x??0)+"%,"+(draft.y??0)+"%) scale("+(draft.zoom??base)+")"}}/></div>
 <label>Zoom · {Math.round((draft.zoom??base)*100)}%<input type="range" min=".5" max="2.8" step=".01" value={draft.zoom??base} onChange={e=>updateDraft({zoom:Number(e.target.value)})}/></label>
 <label>Posizione orizzontale · {draft.x??0}<input type="range" min="-100" max="100" value={draft.x??0} onChange={e=>updateDraft({x:Number(e.target.value)})}/></label>
 <label>Posizione verticale · {draft.y??0}<input type="range" min="-100" max="100" value={draft.y??0} onChange={e=>updateDraft({y:Number(e.target.value)})}/></label>
 <button type="button" onClick={()=>file.current?.click()} disabled={busy}><ImagePlus size={15}/> Sostituisci immagine</button><input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>void upload(e.target.files?.[0])}/>
 <label>Oppure URL HTTPS<input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://…"/></label><button type="button" disabled={!url.trim()} onClick={()=>{try{const u=new URL(url);if(u.protocol!=="https:")throw new Error();updateDraft({src:u.toString()});setUrl("");setError("");}catch{setError("URL HTTPS non valido.");}}}>Usa URL</button>
 {error&&<p role="alert">{error}</p>}<footer><button type="button" onClick={()=>void persist(null)} disabled={busy}><RotateCcw size={14}/> Ripristina</button><button type="button" onClick={()=>void persist({...draft,src:draft.src!==src?draft.src:undefined})} disabled={busy}>{busy?<LoaderCircle size={14}/>:<Check size={14}/>} Salva</button></footer>
 </section></div>,document.body):null;
 return <>{<img className={className+" rq-banner-art-image"} src={current?.src||src} alt={alt} data-banner-id={bannerId} data-art-slot={slot} style={style} decoding="async"/>}{ctx?.owner&&<button type="button" className="rq-banner-art-edit" data-banner-id={bannerId} data-art-slot={slot} onClick={event=>{event.preventDefault();event.stopPropagation();begin();}} aria-label="Modifica artwork"><Pencil size={13}/></button>}{modal}</>;
}
