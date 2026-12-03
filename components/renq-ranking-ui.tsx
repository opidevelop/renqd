"use client";
import {useRef,useState} from "react";
import type {PointerEvent,ReactNode} from "react";
import {Check,ChevronDown,ChevronUp,Layers3,Pencil,Trophy,X} from "lucide-react";
import {RenqReveal} from "@/components/renq-reveal";
import {MusicPreviewButton} from "@/components/music-preview-button";
import {RumixLyricsDisclosure} from "@/components/rumix-lyrics-disclosure";

export type RenqItem={id:string;title:string;title_snapshot:string;sort_order:number;rank_position:number|null;tie_group_id?:string|null;image_url:string|null;description:string|null;preview_url?:string|null;apple_music_url?:string|null;spotify_url?:string|null;lyrics?:string|null};
export type RenqRanking={id:string;public_slug?:string;title:string;mode:string;status:string;visibility:string;participation_mode:string;allow_ties:boolean;settings:Record<string,unknown>;created_at:string;started_at?:string|null;completed_at?:string|null};

export function RenqMusicActions({item}:{item:RenqItem}){
 return <div className="renq-music-actions">
  {item.preview_url&&<MusicPreviewButton src={item.preview_url} title={item.title}/>}
  {item.spotify_url&&<a className="music-action spotify-action" href={item.spotify_url} target="_blank" rel="noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="M6.2 9.2c4.2-1.2 8.5-.7 11.8 1.2M7 12.1c3.6-1 7.1-.5 9.9 1.1M7.8 14.8c2.8-.7 5.5-.3 7.8.9" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round¶»§q«^