"use client";
import {useRef,useState} from "react";
import {ExternalLink,Pause,Play} from "lucide-react";

function getSegment(src: string) {
  try {
    const url = new URL(src, "https://renqd.local");
    const start = Number(url.searchParams.get("start") ?? 0);
    const endValue = url.searchParams.get("end");
    const end = endValue === null ? null : Number(endValue);
    return {
      start: Number.isFinite(start) && start >= 0 ? start : 0,
      end: end !== null && Number.isFinite(end) && end > start ? end : null,
    };
  } catch {
    return { start: 0, end: null as number | null };
  }
}

export function MusicPreviewButton({src,title,fallbackUrl}:{src?:string;title:string;fallbackUrl?:string}) {
 const audioRef=useRef<HTMLAudioElement>(null);
 const [playing,setPlaying]=useState(false);
 const segment = src ? getSegment(src) : {start:0,end:null};
 async function toggle() {
  const audio=audioRef.current;
  if(!audio||!src)return;
  if(playing){audio.pause();setPlaying(false);return;}
  document.querySelectorAll<HTMLAudioElement>("audio[data-renqd-preview]").forEach(other=>{if(other!==audio&&!other.paused){other.pause();other.currentTime=0;}});
  try {
   if(audio.readyState<1){
    audio.load();
    await new Promise<void>((resolve,reject)=>{
     const loaded=()=>resolve();
     const failed=()=>reject(new Error("Audio non disponibile"));
     audio.addEventListener("loadedmetadata",loaded,{once:true});
     audio.addEventListener("error",failed,{once:true});
    });
   }
   audio.currentTime=segment.start;
   await audio.play();
   setPlaying(true);
  } catch { setPlaying(false); }
 }
 const unavailable=!src&&!fallbackUrl;
 return <>
  {src&&<audio ref={audioRef} data-renqd-preview src={src} preload="none"
    onLoadedMetadata={(event)=>{if(segment.start>0)event.currentTarget.currentTime=segment.start;}}
    onTimeUpdate={(event)=>{if(segment.end!==null&&event.currentTarget.currentTime>=segment.end){event.currentTarget.pause();event.currentTarget.currentTime=segment.start;setPlaying(false);}}}
    onEnded={()=>setPlaying(false)} onPause={()=>setPlaying(false)}/>}
  {src?<button type="button" className="music-action preview-action" onClick={()=>void toggle()} aria-label={playing?"Pausa "+title:"Ascolta "+title} title={segment.end!==null?"Ascolta il verso":"Ascolta la canzone"}>{playing?<Pause size={15}/>:<Play size={15}/>}</button>
  :fallbackUrl?<a className="music-action preview-action music-preview-fallback-link" href={fallbackUrl} target="_blank" rel="noopener noreferrer" aria-label={"Apri "+title+" su Apple Music o Spotify"} title="Apri brano su Apple Music o Spotify"><ExternalLink size={15}/></a>
  :<button type="button" className="music-action preview-action" disabled={unavailable} aria-label={"Anteprima non disponibile per "+title} title="Anteprima non disponibile"><Play size={15}/></button>}
 </>;
}
