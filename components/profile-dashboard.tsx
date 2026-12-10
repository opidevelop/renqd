"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { KeyboardEvent, ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useConfirmDialog } from "@/components/confirm-dialog";
import { ProfileFollowLists } from "@/components/profile-follow-lists";
import { ArrowUpRight, BadgeCheck, Camera, FolderPlus, Gamepad2, Globe2, Heart, ImagePlus, LockKeyhole, Music2, Plus, Save, Share2, Sparkles, Trash2, Trophy, Users, Pencil, Search, LoaderCircle, X } from "lucide-react";

type MediaCrop = { x:number; y:number; zoom:number };
type ProfileMediaSettings = { avatar:MediaCrop; banner:MediaCrop };
const defaultCrop:MediaCrop={x:50,y:50,zoom:100};
const profileModeLabels:Record<string,string>={RENQ:"Renq",BATTLE_RENQ:"Battle Renq",SPEED_RENQ:"Speed Renq",GRADE:"Grade",POKEMON_ULTIMATE_FAVOURITE:"Ultimate Favourite",POKEMON_NAME_EM_ALL:"Name ’Em All"};
function normalizeMediaSettings(value:unknown):ProfileMediaSettings{
  const raw=value&&typeof value==="object"?value as Record<string,unknown>:{};
  const normalize=(candidate:unknown):MediaCrop=>{
    const item=candidate&&typeof candidate==="object"?candidate as Record<string,unknown>:{};
    const x=Number(item.x),y=Number(item.y),zoom=Number(item.zoom);
    return {x:Number.isFinite(x)?Math.max(0,Math.min(100,x)):50,y:Number.isFinite(y)?Math.max(0,Math.min(100,y)):50,zoom:Number.isFinite(zoom)?Math.max(100,Math.min(200,zoom)):100};
  };
  return {avatar:normalize(raw.avatar),banner:normalize(raw.banner)};
}

async function isLoadableImageUrl(value:string):Promise<boolean>{
  return new Promise(resolve=>{
    const image=new Image();
    let settled=false;
    const finish=(valid:boolean)=>{if(settled)return;settled=true;window.clearTimeout(timeout);resolve(valid);};
    const timeout=window.setTimeout(()=>finish(false),10000);
    image.referrerPoli...[truncated]