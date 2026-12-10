"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { BannerArtProvider, type BannerArtSettings } from "@/components/banner-art-editor";
import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { usePathname } from "next/navigation";
import { RenqdWheel } from "@/components/renqd-wheel";
import { House, Compass, Inbox, Plus, UserRound, FileText, LogOut, Trophy, ChevronDown, ShieldCheck, Gamepad2, Crown, Music2 } from "lucide-react";
import { NotificationMenu } from "@/components/notification-menu";
const nav=[{href:"/home",label:"Home",icon:House},{href:"/explore",label:"Scopri",icon:Compass},{href:"/create",label:"Crea",icon:Plus},{href:"/rankings",label:"Renq",icon:Trophy},{href:"/pokemon",label:"Pokémon",icon:Gamepad2},{href:"/soundcheck",label:"Soundcheck",icon:Music2},{href:"/drag-race",label:"Drag Race",icon:Crown},{href:"/notes",label:"Appunti",icon:FileText},{href:"/inbox",label:"Attività",icon:Inbox},{href:"/profile",label:"Profilo",icon:UserRound}];
const mobileNav=[{href:"/home",label:"Home",icon:House},{href:"/explore",label:"Scopri",icon:Compass},{href:"/inbox",label:"Attività",icon:Inbox},{href:"/profile",label:"Profilo",icon:UserRound}];
const worldNav=[{href:"/create",label:"Crea un Renq",icon:Trophy,tone:"create"},{href:"/pokemon",label:"Pokémon",icon:Gamepad2,tone:"pokemon"},{href:"/drag-race",label:"Drag Race",icon:Crown,tone:"drag"},{href:"/soundcheck",label:"Soundcheck",icon:Music2,tone:"soundcheck"}];
export function PlatformShell({children,avatarUrl,avatarPosition={x:50,y:50},avatarZoom=100,initialBannerSettings,displayName,username,role,userId}:{children:React.ReactNode;avatarUrl:string|null;avatarPosition?:{x:number;y:number};avatarZoom?:number;initialBannerSettings:BannerArtSettings;displayName:string;username:string;role:string;userId:string}){
 const pathname=usePathname();const [menuOpen,setMenuOpen]=useState(false);const [mo...[truncated]