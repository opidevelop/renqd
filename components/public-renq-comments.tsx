"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { LoaderCircle, MessageCircle, Send } from "lucide-react";

type PublicComment={id:string;body:string;created_at:string;author_id:string;author_name:string;username:string;avatar_url:string|null};

export function PublicRenqComments({rankingId,initialComments,initialCommentCount,currentAuthorName,currentAuthorUsername,currentAuthorAvatarUrl}:{
  rankingId:string;initialComments:PublicComment[];initialCommentCount:number;currentAuthorName:string;currentAuthorUsername:string;currentAuthorAvatarUrl:string|null;
}){
  const [comments,setComments]=useState(initialComments);
  const [count,setCount]=useState(initialCommentCount);
  const [body,setBody]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();const clean=body.trim();if(!clean||busy)return;
    setBusy(true);setError("");
    try{
      const response=await fetch("/api/rankings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"public-add-comment",rankingId,body:clean})});
      const payload=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(typeof payload.error==="string"?payload.error:"Non è stato possibile pubblicare il commento.");
      const row=payload.comment as {id:string;body:string;created_at:string;author_id:string};
      setComments(current=>[...current,{...row,author_name:currentAuthorName,username:currentAuthorUsername,avatar_url:currentAuthorAvatarUrl}]);
      setCount(current=>current+1);setBody("");
    }catch(cause){setError(cause instanceof Error?cause.message:"Errore durante la pubblicazione.");}
    finally{setBusy(false);}
  }
  return <section className="public-renq-comments">
    <header className="public-renq-comments-heading"><div><span>LA CONVERSAZIONE</span><h2>Commenti <small>{count}</small></h2></div><MessageCircle size={21}/></header>
    <form className="public-renq-comment-form" onSubmit={submit}>
      <span className="public-renq-comment-avatar">{currentAuthorAvatarUrl?<img src={currentAuthorAvatarUrl} alt=""/>:currentAuthorName.slice(0,1).toUpperCase()}</span>
      <textarea value={body} onChange={event=>setBody(event.target.value)} maxLength={4000} rows={2} placeholder="Scrivi un commento…" aria-label="Scrivi un commento"/>
      <button type="submit" disabled={!body.trim()||busy} aria-label="Pubblica commento">{busy?<LoaderCircle size={17} className="public-renq-comment-spinner"/>:<Send size={17}/>}</button>
    </form>
    {error&&<p className="public-renq-comment-error" role="alert">{error}</p>}
    {comments.length?<div className="public-renq-comment-list">{comments.map(comment=><article className="public-renq-comment" key={comment.id}>
      <span className="public-renq-comment-avatar">{comment.avatar_url?<img src={comment.avatar_url} alt=""/>:(comment.author_name||"U").slice(0,1).toUpperCase()}</span>
      <div><div className="public-renq-comment-meta">{comment.username?<Link href={"/u/"+comment.username}>{comment.author_name}</Link>:<strong>{comment.author_name}</strong>}<time dateTime={comment.created_at}>{new Date(comment.created_at).toLocaleString("it-IT",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})}</time></div><p>{comment.body}</p></div>
    </article>)}</div>:<p className="public-renq-comments-empty">Ancora nessun commento. Inizia tu la conversazione.</p>}
  </section>;
}
