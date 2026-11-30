"use client";
import {useRef,useState} from "react";
import {ExternalLink,Pause,Play} from "lucide-react";
export function MusicPreviewButton({src,title,fallbackUrl}:{src?:string;title:string;fallbackUrl?:string}){
 const audioRef=useRef<HTMLAudioElement>(null);const[playing,setPlaying]=useState(false);
 async function toggle(){const audio=audioRef.current;if(!audio||!src)return;if(playing){audio.pause();setPlaying(false);return;}document.querySelectorAll<HTMLAudioElement>("audio[data-renqd-preview]").forEach(other=>{if(other!==audio&&!other.paused){other.pause();other.currentTime=0;}});try{await audio.play();setPlaying(true);}catch{setPlaying(false);}}
 const unavailable=!src&&!fallbackUrl;
 return <>{src&&<audio ref={audioRef} data-renqd-preview src={src} preload="none" onEnded={()=>setPlaying(false)} onPause={()=>setPlaying(false)}/>}
  {src?<button type="button" className="music-action preview-action" onClick={()=>void toggle()} aria-label={playing?"Pausa "+title:"Ascolta "+title} title="Ascolta anteprima">{playing?<Pause size={15}/>:<Play size={15}/>}</button>
  :fallbackUrl?<a className="music-action preview-action music-preview-fallback-link" href={fallbackUrl} target="_blank" rel="noopener noreferrer" aria-label={"Apri "+title+" su Apple Music o Spotify"} title="Apri brano su Apple Music o Spotify"><ExternalLink size={15}/></a>
  :<button type="button" className="music-action preview-action" disabled={unavailable} aria-label={"Anteprima non disponibile per "+title} title="Anteprima non disponibile"><Play size={15}/></button>}</>;
}
