"use client";
import {createContext,useCallback,useContext,useEffect,useRef,useState} from "react";
import type {CSSProperties,ReactNode,PointerEvent as ReactPointerEvent} from "react";
import {createPortal} from "react-dom";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";
import {Pencil,ImagePlus,RotateCcw,Check,X,LoaderCircle,Type,Palette} from "lucide-react";
type Override={src?:string;x?:number;y?:number;zoom?:number};type Segment={text:string;color?:string};type BannerMeta={backgroundColor?:string;backgroundImage?:string;segments?:Segment[];textX?:number;textY?:number};type Settings=Record<string,Record<string,any>>;type Target={id:string;slot:number;src:string;kind:"art"|"banner"};
type Ctx={owner:boolean;settings:Settings;previews:Settings;setPreview:(id:string,slot:number,value:any|null)=>void;save:(id:string,slot:number,value:any|null)=>Promise<void>;open:(target:Target)=>void};
const C=createContext<Ctx|null>(null),metaKey="$banner";
const targetKey=(value:Target)=>value.kind==="banner"?metaKey:String(value.slot);
export function BannerArtProvider({children,isOwner}:{children:ReactNode;isOwner:boolean}){
 const [settings,setSettings]=useState<Settings>({}),[previews,setPreviews]=useState<Settings>({}),[target,setTarget]=useState<Target|null>(null),[draft,setDraft]=useState<any>({}),[busy,setBusy]=useState(false),[error,setError]=useState(""),[url,setUrl]=useState("");
 const file=useRef<HTMLInputElement>(null),textArea=useRef<HTMLTextAreaElement>(null),panelRef=useRef<HTMLElement|null>(null),dragRef=useRef<{offsetX:number;offsetY:number}|null>(null);
 const [panelPosition,setPanelPosition]=useState<{x:number;y:number}|null>(null);
 function startPanelDrag(e:ReactPointerEvent<HTMLElement>){if((e.target as HTMLElement).closest("button"))return;const rect=panelRef.current?.getBoundingClientRect();if(!rect)return;dragRef.current={offsetX:e.clientX-rect.left,offsetY:e.clientY-rect.top};setPanelPosition({x:rect.left,y:rect.top});e.currentTarget.setPointerCapture(e.pointerId);e.preventDefault();}
 function movePanel(e:ReactPointerEvent<HTMLElement>){if(!dragRef.current||!panelRef.current)return;const rect=panelRef.current.getBoundingClientRect(),width=rect.width,height=rect.height,maxX=window.innerWidth-width-8,maxY=window.innerHeight-height-8;setPanelPosition({x:Math.max(8,Math.min(maxX,e.clientX-dragRef.current.offsetX)),y:Math.max(8,Math.min(maxY,e.clientY-dragRef.current.offsetY))});}
 function stopPanelDrag(e:ReactPointerEvent<HTMLElement>){dragRef.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}
 const setPreview=useCallback((id:string,slot:number,value:any|null)=>{setPreviews(current=>{const next:Settings={...current,[id]:{...(current[id]||{})}};if(value)next[id][String(slot)]=value;else{delete next[id][String(slot)];if(!Object.keys(next[id]).length)delete next[id];}return next;});},[]);
 useEffect(()=>{let live=true;fetch("/api/site-banner-art",{cache:"no-store"}).then(r=>r.json()).then(v=>{if(live&&v.settings)setSettings(v.settings);}).catch(()=>{});return()=>{live=false;};},[]);
 const save=useCallback(async(id:string,slot:number,value:any|null)=>{const next:Settings={...settings,[id]:{...(settings[id]||{})}};if(value)next[id][String(slot)]=value;else{delete next[id][String(slot)];if(!Object.keys(next[id]).length)delete next[id];}const r=await fetch("/api/site-banner-art",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({settings:next})});const result=await r.json();if(!r.ok)throw new Error(result.error||"Salvataggio non riuscito.");setSettings(next);},[settings]);
 const open=useCallback((value:Target)=>{const existing=value.kind==="banner"?(previews[value.id]?.[metaKey]??settings[value.id]?.[metaKey]??{}):(previews[value.id]?.[String(value.slot)]??settings[value.id]?.[String(value.slot)]??{});setTarget(value);setDraft(value.kind==="banner"?{backgroundColor:existing.backgroundColor??"",backgroundImage:existing.backgroundImage??"",segments:existing.segments??[],textX:existing.textX??0,textY:existing.textY??0}:{src:existing.src??value.src,x:existing.x??0,y:existing.y??0,zoom:existing.zoom??(value.id.startsWith("home-")?1:1.08)});setUrl("");setError("");},[previews,settings]);
 const close=()=>{if(target)setPreview(target.id,targetKey(target),null);setTarget(null);setError("");};
 const update=(patch:any)=>{if(!target)return;const next={...draft,...patch};setDraft(next);setPreview(target.id,targetKey(target),next);};
 async function upload(f?:File){if(!f||!target)return;if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>8*1024*1024){setError("Usa JPG, PNG o WebP fino a 8 MB.");return;}setBusy(true);try{const db=createClient(),auth=await db.auth.getUser();if(!auth.data.user)throw new Error("Sessione non valida.");const ext=f.type==="image/jpeg"?"jpg":f.type==="image/png"?"png":"webp",path=auth.data.user.id+"/"+target.id+"/"+(target.kind==="banner"?"background":target.slot)+"/"+crypto.randomUUID()+"."+ext;const up=await db.storage.from("banner-artwork").upload(path,f,{contentType:f.type,cacheControl:"31536000"});if(up.error)throw up.error;const image=db.storage.from("banner-artwork").getPublicUrl(path).data.publicUrl;update(target.kind==="banner"?{backgroundImage:image}:{src:image});}catch(e){setError(e instanceof Error?e.message:"Upload non riuscito.");}finally{setBusy(false);if(file.current)file.current.value="";}}
 async function persist(value:any|null){if(!target)return;setBusy(true);try{await save(target.id,targetKey(target),value);setPreview(target.id,targetKey(target),null);setTarget(null);}catch(e){setError(e instanceof Error?e.message:"Salvataggio non riuscito.");}finally{setBusy(false);}}
 const fallbackText=target?.id==="home-drag-race"?"Own your\\nspotlight.":"Il tuo mondo.\\nLe tue scelte.";
 const textValue=(draft.segments??[]).map((s:Segment)=>s.text).join("")||fallbackText;
 function colorSelection(color:string){const el=textArea.current;if(!el)return;const start=el.selectionStart,end=el.selectionEnd;if(start===end){setError("Seleziona prima una parola o una lettera nel testo.");return;}const source=(draft.segments?.length?draft.segments:[{text:fallbackText}]) as Segment[];const result:Segment[]=[];let cursor=0;for(const segment of source){const segmentStart=cursor,segmentEnd=cursor+segment.text.length,from=Math.max(start,segmentStart),to=Math.min(end,segmentEnd);if(from>=to){result.push(segment);}else{const before=segment.text.slice(0,from-segmentStart),selected=segment.text.slice(from-segmentStart,to-segmentStart),after=segment.text.slice(to-segmentStart);if(before)result.push({text:before,color:segment.color});if(selected)result.push({text:selected,color});if(after)result.push({text:after,color:segment.color});}cursor=segmentEnd;}update({segments:result});setError("");}
 const panel=target&&typeof document!=="undefined"?createPortal(<aside ref={panelRef} className="rq-banner-editor-dock" style={panelPosition?{left:panelPosition.x,top:panelPosition.y,right:"auto",bottom:"auto"}:undefined} role="dialog" aria-label="Editor banner">
 <header onPointerDown={startPanelDrag} onPointerMove={movePanel} onPointerUp={stopPanelDrag} onPointerCancel={stopPanelDrag}><div><small>RENQD · STUDIO GRAFICO</small><h2>{target.kind==="banner"?"Sfondo e testo":"Artwork del banner"}</h2><p>{target.id.replaceAll("-"," ")}</p></div><button type="button" onClick={close} aria-label="Chiudi editor"><X size={17}/></button></header>
 {target.kind==="art"?<>
 <div className="rq-editor-preview"><img src={draft.src||target.src} alt="" style={{transform:"translate("+(draft.x??0)+"%,"+(draft.y??0)+"%) scale("+(draft.zoom??1)+")"}}/></div>
 <label>Zoom · {Math.round((draft.zoom??1)*100)}%<input type="range" min=".5" max="2.8" step=".01" value={draft.zoom??1} onChange={e=>update({zoom:Number(e.target.value)})}/></label>
 <label>Posizione orizzontale · {draft.x??0}<input type="range" min="-100" max="100" value={draft.x??0} onChange={e=>update({x:Number(e.target.value)})}/></label>
 <label>Posizione verticale · {draft.y??0}<input type="range" min="-100" max="100" value={draft.y??0} onChange={e=>update({y:Number(e.target.value)})}/></label>
 <button type="button" onClick={()=>file.current?.click()} disabled={busy}><ImagePlus size={15}/> Sostituisci artwork</button><input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>void upload(e.target.files?.[0])}/>
 <label>Oppure URL HTTPS<input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://…"/></label>
 <button type="button" disabled={!url.trim()} onClick={()=>{try{const u=new URL(url);if(u.protocol!=="https:")throw new Error();update({src:u.toString()});setUrl("");setError("");}catch{setError("URL HTTPS non valido.");}}}>Usa URL</button>
 </>:<>
 <section className="rq-editor-section"><h3><Palette size={15}/> Sfondo</h3>
 <label>Colore di base<input type="color" value={draft.backgroundColor||"#25213a"} onChange={e=>update({backgroundColor:e.target.value})}/></label>
 <label>Immagine di sfondo (URL HTTPS)<input value={url||draft.backgroundImage||""} onChange={e=>setUrl(e.target.value)} placeholder="https://…"/></label>
 <div className="rq-editor-actions"><button type="button" onClick={()=>file.current?.click()}><ImagePlus size={14}/> Carica sfondo</button><button type="button" onClick={()=>{update({backgroundImage:""});setUrl("");}}>Rimuovi immagine</button></div><input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>void upload(e.target.files?.[0])}/>
 <button type="button" disabled={!url.trim()} onClick={()=>{try{const u=new URL(url);if(u.protocol!=="https:")throw new Error();update({backgroundImage:u.toString()});setUrl("");setError("");}catch{setError("URL HTTPS non valido.");}}}>Applica URL sfondo</button></section>
 <section className="rq-editor-section"><h3><Type size={15}/> Testo del banner</h3><textarea ref={textArea} rows={4} value={textValue||"Il tuo mondo.\nLe tue scelte."} onChange={e=>update({segments:[{text:e.target.value}]})}/>
 <label>Spostamento orizzontale · {draft.textX??0}<input type="range" min="-30" max="30" step="1" value={draft.textX??0} onChange={e=>update({textX:Number(e.target.value)})}/></label>
 <label>Spostamento verticale · {draft.textY??0}<input type="range" min="-40" max="40" step="1" value={draft.textY??0} onChange={e=>update({textY:Number(e.target.value)})}/></label>
 <label>Colore da applicare alla selezione<input type="color" defaultValue="#ff8a35" id="rq-segment-color"/></label><button type="button" onClick={()=>{const el=document.getElementById("rq-segment-color") as HTMLInputElement|null;colorSelection(el?.value||"#ff8a35");}}><Palette size={14}/> Colora testo / singola lettera selezionata</button><p className="rq-editor-hint">Seleziona una o più lettere nel campo, scegli un colore e applicalo. Ripeti per altre parti.</p></section>
 </>}
 {error&&<p className="rq-editor-error" role="alert">{error}</p>}
 <footer><button type="button" onClick={()=>void persist(null)} disabled={busy}><RotateCcw size={14}/> Ripristina predefinito</button><button type="button" className="rq-editor-save" onClick={()=>void persist(target.kind==="banner"?{...draft,backgroundImage:draft.backgroundImage||undefined}:draft)} disabled={busy}>{busy?<LoaderCircle size={14}/>:<Check size={14}/>} Salva modifiche</button></footer>
 </aside>,document.body):null;
 return <C.Provider value={{owner:isOwner,settings,previews,setPreview,save,open}}>{children}{panel}</C.Provider>;
}
export function BannerArtImage({bannerId,slot,src,alt="",className}:{bannerId:string;slot:number;src:string;alt?:string;className:string}){
 const ctx=useContext(C),saved=ctx?.settings[bannerId]?.[String(slot)],preview=ctx?.previews[bannerId]?.[String(slot)],current=preview??saved,home=bannerId.startsWith("home-"),base=home?1:1.08,zoom=current?.zoom??base;
 const style={"--rq-art-x":(current?.x??0)+"%","--rq-art-y":(current?.y??0)+"%","--rq-art-zoom":String(zoom),"--rq-art-hover-zoom":String(Math.min(3,zoom*1.07))} as CSSProperties;
 const edit=ctx?.owner?<button type="button" className="rq-banner-art-edit" onClick={e=>{e.preventDefault();e.stopPropagation();ctx.open({id:bannerId,slot,src,kind:"art"});}} data-art-slot={slot} aria-label="Modifica artwork"><Pencil size={13}/></button>:null;
 return <>{<img className={className+" rq-banner-art-image"} src={current?.src||src} alt={alt} data-banner-id={bannerId} data-art-slot={slot} style={style} decoding="async"/>}{edit}</>;
}
export function BannerHomeLink({bannerId,href,className,defaultBackground,children}:{bannerId:string;href:string;className:string;defaultBackground:string;children:ReactNode}){
 const ctx=useContext(C),meta=(ctx?.previews[bannerId]?.[metaKey]??ctx?.settings[bannerId]?.[metaKey]??{}) as BannerMeta;
 const style={"--rq-home-bg-color":meta.backgroundColor||"transparent","--rq-home-bg-image":meta.backgroundImage?'url("'+meta.backgroundImage+'")':'url("'+defaultBackground+'")'} as CSSProperties;
 return <Link href={href} className={className} style={style}>{children}{ctx?.owner&&<button type="button" className="rq-home-banner-edit" onClick={e=>{e.preventDefault();e.stopPropagation();ctx.open({id:bannerId,slot:0,src:"",kind:"banner"});}} aria-label="Modifica sfondo e testo banner"><Pencil size={14}/><span>Modifica banner</span></button>}</Link>;
}
export function BannerHomeTitle({bannerId,defaultText,className}:{bannerId:string;defaultText:string;className:string}){
 const ctx=useContext(C),meta=(ctx?.previews[bannerId]?.[metaKey]??ctx?.settings[bannerId]?.[metaKey]??{}) as BannerMeta,segments=meta.segments?.length?meta.segments:[{text:defaultText}];
 return <strong className={className} style={{transform:`translate(${meta.textX??0}%, ${meta.textY??0}%)`}}>{segments.map((segment,index)=><span key={index} style={{color:segment.color||"inherit",whiteSpace:"pre-wrap"}}>{segment.text}</span>)}</strong>;
}
