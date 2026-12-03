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
  ¶»§q«^