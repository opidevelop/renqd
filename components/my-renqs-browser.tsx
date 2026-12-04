"use client";

import { useEffect, useState } from "react";
import { RenqCoverPicker } from "@/components/renq-cover-picker";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Clapperboard, Gamepad2, Music2, Plus, Search, SlidersHorizontal, Trophy, X, Trash2, Pencil } from "lucide-react";
import { useConfirmDialog } from "@/components/confirm-dialog";

type RenqCard = {
  id: string; public_slug: string; title: string; mode: string; created_at: string;
  rows: { title: string; image_url?: string | null; rank_position?: number | null }[]; elapsedSeconds?: number | null;
  category: string; contentType?: string; coverImage: string | null; coverImagePath: string | null; coverPosition: { x: number; y: number };
};
const categoryLabels: Record<string,string> = { music:"Musica", games:"Videogiochi", film:"Film e serie", books:"Libri", sport:"Sport", food:"Cibo", travel:"Viaggi", "drag-race":"Drag Race", custom:"Personalizzato" };
const modeLabels: Record<string,string> = { RENQ:"Renq classico", BATTLE_RENQ:"Battle Renq", SPEED_RENQ:"Speed Renq", GRADE:"Grade", POKEMON_ULTIMATE_FAVOURITE:"Ultimate Favourite", POKEMON_NAME_EM_ALL:"Name ’Em All" };
const categoryIcons: Record<string,typeof Music2> = { music:Music2, games:Gamepad2, film:Clapperboard, books:BookOpen, sport:Trophy };

export function MyRenqsBrowser({ initialItems }: { initialItems: RenqCard[] }) {
  const [items,setItems] = useState(initialItems);
  const [query,setQuery] = useState("");
  const [category,setCategory] = useState("");
  const [mode,setMode] = useState("");
  const [sortOrder,setSortOrder] = useState("newest");
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  const [deletedIds,setDeletedIds] = useState<string[]>([]);
  const [editingCoverId,setEditingCoverId] = useState<string|null>(null);
  const [coverBusy,setCoverBusy] = useState(false);
  const { confirm, dialog } = useConfirmDialog();

  useEffect(() => {
    if (!query.trim() && !category && !mode) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true); setError("");
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q",query.trim());
        if (category) params.set("category",category);
        if (mode) params.set("mode",mode);
        const response = await fetch("/api/my-renqs?" + params.toString(), { signal: controller.signal, cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Ricerca non disponibile.");
        setItems(result.items ?? []);
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
        setError(e instanceof Error ? e.message : "Ricerca non disponibile.");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 280);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [query,category,mode,initialItems]);

  const filteredItems = items.filter(item => !deletedIds.includes(item.id));
  const visibleItems = [...filteredItems].sort((a,b) => {
    if (sortOrder === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    if (sortOrder === "title_asc") return a.title.localeCompare(b.title, "it", { sensitivity: "base" });
    if (sortOrder === "title_desc") return b.title.localeCompare(a.title, "it", { sensitivity: "base" });
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
  const reset = () => { setQuery(""); setCategory(""); setMode(""); setSortOrder("newest"); };
  async function updateCover(item:RenqCard,path:string|null,previewUrl:string|null,position=item.coverPosition) {
    if(coverBusy)return;
    setCoverBusy(true);setError("");setMessage("");
    try{
      const response=await fetch("/api/rankings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"update-cover",rankingId:item.id,coverImagePath:path,coverImageUrl:path?null:previewUrl,coverPosition:position})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error??"Non è stato possibile aggiornare la copertina.");
      setItems(current=>current.map(row=>row.id===item.id?{...row,coverImage:previewUrl??row.rows.find(entry=>entry.image_url)?.image_url??null,coverImagePath:path,coverPosition:position}:row));
      setMessage(typeof result.warning==="string"?result.warning:"Copertina aggiornata.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Non è stato possibile aggiornare la copertina.");}
    finally{setCoverBusy(false);}
  }
  async function deleteRenq(item:RenqCard) {
    if(!(await confirm({title:"Spostare il Renq nel cestino?",description:"Potrai ripristinarlo in seguito dalla sezione Cestino.",confirmLabel:"Sposta nel cestino",tone:"danger"})))return;
    setError("");setMessage("");
    try{
      const response=await fetch("/api/rankings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"delete-renq",rankingId:item.id})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error??"Non è stato possibile eliminare il Renq.");
      setItems(current=>current.filter(row=>row.id!==item.id));
      setDeletedIds(current=>current.includes(item.id)?current:[...current,item.id]);
      setMessage("Renq spostato nel cestino.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Non è stato possibile eliminare il Renq.");}
  }
  return <div className="my-renqs-page">
    <header className="my-renqs-header"><div><span className="page-eyebrow"><Trophy size={14}/> LA TUA COLLEZIONE</span><h1>Renq</h1><p>Le classifiche che hai deciso di conservare, tutte in un unico posto.</p></div><div className="my-renqs-header-actions"><Link href="/rankings/trash" className="my-renqs-trash-link"><Trash2 size={16}/> Cestino</Link><Link href="/create" className="my-renqs-create"><Plus size={17}/> Crea un Renq</Link></div></header>
    <div className="my-renqs-summary" aria-live="polite"><div className="my-renqs-results-count"><strong>{visibleItems.length.toLocaleString("it-IT")}</strong><span>{visibleItems.length === 1 ? "classifica" : "classifiche"}</span></div><p>{loading ? "Aggiornamento dei risultati…" : query || category || mode ? "Risultati aggiornati in base alla tua ricerca." : "Le tue classifiche, raccolte in un unico spazio."}</p></div>
    <section className="my-renqs-filters">
      <label className="my-renqs-search"><Search size={17}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Cerca un Renq per titolo…"/>{query && <button type="button" onClick={()=>setQuery("")} aria-label="Cancella ricerca"><X size={15}/></button>}</label>
      <label><SlidersHorizontal size={15}/><select value={category} onChange={event=>setCategory(event.target.value)}><option value="">Tutte le categorie</option>{Object.entries(categoryLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label><select value={mode} onChange={event=>setMode(event.target.value)}><option value="">Tutte le tipologie</option><option value="RENQ">Renq classico</option><option value="BATTLE_RENQ">Battle Renq</option><option value="SPEED_RENQ">Speed Renq</option></select></label>
      <label className="my-renqs-sort"><select value={sortOrder} onChange={event=>setSortOrder(event.target.value)} aria-label="Ordina i Renq"><option value="newest">Più recenti</option><option value="oldest">Meno recenti</option><option value="title_asc">Titolo A–Z</option><option value="title_desc">Titolo Z–A</option></select></label>
      {(query||category||mode||sortOrder!=="newest") && <button type="button" className="my-renqs-reset" onClick={reset}>Azzera filtri</button>}
    </section>
    {loading && <p className="my-renqs-loading">Aggiornamento risultati…</p>}
    {error && <p className="my-renqs-error" role="alert">{error}</p>}{message && <p className="my-renqs-feedback" role="status">{message}</p>}
    {!visibleItems.length ? <div className="my-renqs-empty"><span className="my-renqs-empty-icon"><Trophy size={25}/></span><h2>{query||category||mode ? "Nessun Renq trovato." : "La tua collezione inizia da qui."}</h2><p>{query||category||mode ? "Prova a cambiare i termini di ricerca o i filtri." : "Quando completi un Renq, lo troverai automaticamente in questa pagina."}</p>{!(query||category||mode) && <Link href="/create">Crea il tuo primo Renq <ArrowUpRight size={16}/></Link>}</div> : <div className="my-renqs-grid">{visibleItems.map(item=>{
      const Icon = categoryIcons[item.category] ?? Trophy;
      return <article className="my-renq-card-shell" key={item.id}>
        <Link href={(item.mode === "POKEMON_ULTIMATE_FAVOURITE" || item.mode === "POKEMON_NAME_EM_ALL") ? "/r/" + (item.public_slug || item.id) : "/renq/" + (item.public_slug || item.id)} className="my-renq-card"><div className="my-renq-card-art">{item.coverImage ? <img src={item.coverImage} alt="" loading="lazy" style={{objectPosition:item.coverPosition.x+"% "+item.coverPosition.y+"%"}}/> : <span><Icon size={25}/></span>}<div className="my-renq-card-art-shade"/><div className="my-renq-card-top"><span className="my-renq-category"><Icon size={14}/>{categoryLabels[item.category] ?? "Renq"}</span><span className="my-renq-mode">{item.contentType === "Rate-A-Queen" ? "Rate-A-Queen · " + (modeLabels[item.mode] ?? "Renq") : modeLabels[item.mode] ?? "Renq"}</span></div></div><h2>{item.title}</h2><p className="my-renq-card-meta">{item.rows.length} elementi{item.mode==="SPEED_RENQ"&&item.elapsedSeconds!=null?" · Tempo: "+Math.floor(item.elapsedSeconds/60)+"m "+String(item.elapsedSeconds%60).padStart(2,"0")+"s":""} <i>·</i> Creato il {new Date(item.created_at).toLocaleDateString("it-IT",{day:"2-digit",month:"short",year:"numeric"})}</p><div className="my-renq-preview">{item.rows.slice(0,3).map((row,index)=><div key={index}><span>{String(row.rank_position??index+1).padStart(2,"0")}</span><strong>{row.title}</strong></div>)}</div><div className="my-renq-card-bottom"><span>Apri classifica</span><ArrowUpRight size={17}/></div></Link>
        <button type="button" className="my-renq-card-edit" onClick={()=>setEditingCoverId(current=>current===item.id?null:item.id)} aria-label={"Modifica copertina di "+item.title} aria-expanded={editingCoverId===item.id}><Pencil size={15}/></button>
        <button type="button" className="my-renq-card-delete" onClick={()=>void deleteRenq(item)} aria-label={"Sposta "+item.title+" nel cestino"}><Trash2 size={15}/></button>
        {editingCoverId===item.id&&<div className="my-renq-cover-editor" onClick={event=>event.stopPropagation()}><div className="my-renq-cover-editor-head"><strong>Modifica copertina</strong><button type="button" onClick={()=>setEditingCoverId(null)} aria-label="Chiudi editor copertina"><X size={15}/></button></div><RenqCoverPicker value={item.coverImage} onChange={(path,url)=>void updateCover(item,path,url,item.coverPosition)} focusPosition={item.coverPosition} onFocusPreview={position=>setItems(current=>current.map(row=>row.id===item.id?{...row,coverPosition:position}:row))} onFocusChange={position=>void updateCover(item,item.coverImagePath,item.coverImage,position)} onReset={()=>void updateCover(item,null,null,{x:50,y:50})} canReset={Boolean(item.coverImagePath)||Boolean(item.coverImagePath===null&&item.coverImage&&!item.rows.some(row=>row.image_url===item.coverImage))||item.coverPosition.x!==50||item.coverPosition.y!==50} variant="panel"/></div>}
      </article>;
    })}</div>}
    {dialog}
  </div>;
}
