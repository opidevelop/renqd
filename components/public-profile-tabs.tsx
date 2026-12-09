"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FolderPlus, Gamepad2, Music2, Sparkles, Trophy } from "lucide-react";

type ProfileTab = "COLLECTIONS" | "RENQ" | "POKEMON" | "DRAG_RACE" | "SOUNDCHECK";
const fromQuery = (value:string|null):ProfileTab => value==="collections"?"COLLECTIONS":value==="pokemon"?"POKEMON":value==="drag-race"?"DRAG_RACE":value==="soundcheck"?"SOUNDCHECK":"RENQ";
const toQuery = (value:ProfileTab) => value.toLowerCase().replace("_","-");

export function PublicProfileTabs({collections,renqs,pokemon,dragRace,soundcheck}:{collections:ReactNode;renqs:ReactNode;pokemon:ReactNode;dragRace:ReactNode;soundcheck:ReactNode}) {
  const searchParams=useSearchParams();
  const pathname=usePathname();
  const router=useRouter();
  const [active,setActive]=useState<ProfileTab>(()=>fromQuery(searchParams.get("section")));
  useEffect(()=>{setActive(fromQuery(searchParams.get("section")));},[searchParams]);
  const selectTab=(value:ProfileTab)=>{
    setActive(value);
    router.replace(pathname+"?section="+toQuery(value),{scroll:false});
  };
  return <>
    <nav className="profile-content-tabs" aria-label="Sezioni del profilo" role="tablist">
      <button id="public-profile-tab-collections" type="button" role="tab" aria-controls="public-profile-panel-collections" aria-selected={active==="COLLECTIONS"} tabIndex={active==="COLLECTIONS"?0:-1} className={active==="COLLECTIONS"?"is-active":""} onClick={()=>selectTab("COLLECTIONS")}><FolderPlus size={15}/> Collezioni</button>
      <button id="public-profile-tab-renq" type="button" role="tab" aria-controls="public-profile-panel-renq" aria-selected={active==="RENQ"} tabIndex={active==="RENQ"?0:-1} className={active==="RENQ"?"is-active":""} onClick={()=>selectTab("RENQ")}><Trophy size={15}/> Renq</button>
      <button id="public-profile-tab-pokemon" type="button" role="tab" aria-controls="public-profile-panel-pokemon" aria-selected={active==="POKEMON"} tabIndex={active==="POKEMON"?0:-1} className={active==="POKEMON"?"is-active":""} onClick={()=>selectTab("POKEMON")}><Gamepad2 size={15}/> Pokémon</button>
      <button id="public-profile-tab-drag-race" type="button" role="tab" aria-controls="public-profile-panel-drag-race" aria-selected={active==="DRAG_RACE"} tabIndex={active==="DRAG_RACE"?0:-1} className={active==="DRAG_RACE"?"is-active":""} onClick={()=>selectTab("DRAG_RACE")}><Sparkles size={15}/> Drag Race</button>
      <button id="public-profile-tab-soundcheck" type="button" role="tab" aria-controls="public-profile-panel-soundcheck" aria-selected={active==="SOUNDCHECK"} tabIndex={active==="SOUNDCHECK"?0:-1} className={active==="SOUNDCHECK"?"is-active":""} onClick={()=>selectTab("SOUNDCHECK")}><Music2 size={15}/> Soundcheck</button>
    </nav>
    {active==="COLLECTIONS"?<div id="public-profile-panel-collections" role="tabpanel" aria-labelledby="public-profile-tab-collections">{collections}</div>:active==="RENQ"?<div id="public-profile-panel-renq" role="tabpanel" aria-labelledby="public-profile-tab-renq">{renqs}</div>:active==="POKEMON"?<section id="public-profile-panel-pokemon" role="tabpanel" aria-labelledby="public-profile-tab-pokemon" className="profile-pokemon-integrated" data-hub="pokemon"><div className="profile-section-heading"><div><span>IL SUO SPAZIO POKÉMON</span><h2>Pokémon</h2><p>Traguardi e collezioni della sua esperienza Pokémon.</p></div></div>{pokemon}</section>:active==="DRAG_RACE"?<section id="public-profile-panel-drag-race" role="tabpanel" aria-labelledby="public-profile-tab-drag-race" className="profile-drag-race-integrated" data-hub="drag-race">{dragRace}</section>:<section id="public-profile-panel-soundcheck" role="tabpanel" aria-labelledby="public-profile-tab-soundcheck" className="profile-soundcheck-integrated" data-hub="soundcheck">{soundcheck}</section>}
  </>;
}
