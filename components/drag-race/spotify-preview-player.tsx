"use client";
import {useEffect,useRef,useState} from "react";
import {Pause,Play} from "lucide-react";
type Props={src:string;volume?:number;autoPlay?:boolean;label?:string;maxDurationSeconds?:number;onError?:()=>void;onCanPlay?:()=>void};
const format=(value:number)=>{if(!Number.isFinite(value)||value<0)return "0:00";const seconds=Math.floor(value);return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");};
export function SpotifyPreviewPlayer({src,volume=1,autoPlay=false,label="Anteprima audio",maxDurationSeconds,onError,onCanPlay}:Props){
 const audio=useRef<HTMLAudioElement>(null);const [playing,setPlaying]=useState(false);const [current,setCurrent]=useState(0);const [duration,setDuration]=useState(0);
 useEffect(()=>{const node=audio.current;if(!node)return;node.currentTime=0;setCurrent(0);setDuration(0);setPlaying(false);if(autoPlay)void node.play().then(()=>setPlaying(true)).catch(()=>setPlaying(false));},[src,autoPlay]);
 useEffect(()=>{if(audio.current)audio.current.volume=Math.max(0,Math.min(1,volume));},[volume]);
 async function toggle(){const node=audio.current;if(!node)return;if(node.paused){try{await node.play();setPlaying(true);}catch{setPlaying(false);}}else{node.pause();setPlaying(false);}}
 function seek(value:number){const node=audio.current;if(!node||!Number.isFinite(value))return;node.currentTime=value;setCurrent(value);}
 return <div aria-label={label} style={{width:"min(100%,300px)",margin:"16px auto 0",display:"flex",alignItems:"center",gap:12,padding:"10px 14px",borderRadius:999,background:"linear-gradient(110deg,#35243f,#4a2d4d)",color:"#fff",border:"1px solid #68415f",boxShadow:"0 7px 18px rgba(65,35,67,.14)",boxSizing:"border-box"}}>
  <audio ref={audio} src={src} preload="metadata" style={{display:"none"}} onTimeUpdate={event=>{setCurrent(event.currentTarget.currentTime);if(maxDurationSeconds&&event.currentTarget.currentTime>=maxDurationSeconds){event.currentTarget.pause();event.currentTarget.currentTime=0;setCurrent(0);}}} onLoadedMetadata={event=>setDuration(Number.isFinite(event.currentTarget.duration)?event.currentTarget.duration:0)} onError={onError} onCanPlay={onCanPlay} onEnded={()=>setPlaying(false)} onPause={()=>setPlaying(false)} onPlay={()=>setPlaying(true)}/>
  <button type="button" onClick={()=>void toggle()} aria-label={playing?"Pausa":"Riproduci"} style={{width:34,height:34,border:0,borderRadius:"50%",background:"#f7e8f3",color:"#9f347f",display:"grid",placeItems:"center",flex:"0 0 auto",cursor:"pointer"}}>{playing?<Pause size={16} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}</button>
  <span style={{fontSize:11,fontVariantNumeric:"tabular-nums",color:"#f0dce9",minWidth:34}}>{format(current)}</span>
  <input aria-label="Posizione del brano" type="range" min={0} max={duration||1} step={0.1} value={Math.min(current,duration||1)} onChange={event=>seek(Number(event.target.value))} style={{flex:1,minWidth:0,accentColor:"#d65aa8",height:4,cursor:"pointer"}}/>
  <span style={{fontSize:11,fontVariantNumeric:"tabular-nums",color:"#d5d5d5",minWidth:34,textAlign:"right"}}>{format(duration)}</span>
 </div>;
}