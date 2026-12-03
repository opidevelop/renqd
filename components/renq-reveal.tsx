"use client";
import {useEffect,useRef,useState} from "react";
import type {ReactNode,TouchEvent} from "react";
import {AnimatePresence,motion} from "framer-motion";
import {ArrowLeft,ArrowRight,Trophy,Sparkles,Crown,Medal,Pause,Play} from "lucide-react";
import {highQualityImageUrl} from "@/lib/image-quality";
import {MusicPreviewButton} from "@/components/music-preview-button";
import {RumixLyricsDisclosure} from "@/components/rumix-lyrics-disclosure";
type RevealItem={id:string;title:string;image_url:string|null;description?:string|null;preview_url?:string|null;rank_position:number|null;tie_group_id?:string|null;score?:number|null;gradeLabel?:string|null;gradeColor?:string|null};
type Props={title:string;mode:string;category:string;contentType:string;coverImageUrl:string|null;coverPosition?:{x:number;y:number};participationMode?:string;allowTies?:boolean;showLyrics?:boolean;gradeAverage?:number|null;participantPlacements?:ParticipantPlacement[];items:RevealItem[];actions:ReactNode};
type Placement={position:number;items:RevealItem[]};
type ParticipantPlacement={userId:string;username:string;displayName:string;avatarUrl:string|null;placements:Record<string,{rankPosition:number|null;score:number|null}>};
type Slide={type:"cover"|"details"|"stats"|"podium-intro"|"winner-intro"|"summary"}|{type:"item";placement:Placement};
function RevealAudio({src}:{src:string}){const ref=useRef<HTMLAudioElement>(null);const[playing,setPlaying]=useState(false);
 useEffect(()=>{const audio=ref¶»§q«^