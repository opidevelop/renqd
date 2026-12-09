"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";

export function PublicProfileTabs({collections,renqs,pokemon,dragRace,soundcheck}:{collections:ReactNode;renqs:ReactNode;pokemon:ReactNode;dragRace:ReactNode;soundcheck:ReactNode}) {
  const searchParams=useSearchParams();
  const [active,setActive]=useState<"COLLECTIONS"|"RENQ"|"POKEMON"|"DRAG_RACE"|"SOUNDCHECK">(()=>searchParams.get("section")==="drag-race"?"DRAG_RACE":searchParams.get("section")==="soundcheck"?"SOUNDCHECK":searchParams.get("section")==="pokemon"?"POKEMON":"RENQ");
  return <>
    <nav className="profile-content-tabs" aria-label="Sezioni del profilo">
      <button type="button" className={active==="COLLECTIONS"?"is-active":""} aria-pressed={active==="COLLECTIONS"} onClick={()=>setActive("COLLECTIONS")}>Collezioni</button>
      <button type="button" className={active==="RENQ"?"is-active":""} aria-pressed={active==="RENQ"} onClick={()=>setActive("RENQ")}>Renq</button>
      <button type="button" className={active==="POKEMON"?"is-active":""} aria-pressed={active==="POKEMON"} onClick={()=>setActive("POKEMON")}>Pokémon</button>
      <button type="button" className={active==="DRAG_RACE"?"is-active":""} aria-pressed={active==="DRAG_RACE"} onClick={()=>setActive("DRAG_RACE")}>Drag Race</button>
      <button type="button" className={active==="SOUNDCHECK"?"is-active":""} aria-pressed={active==="SOUNDCHECK"} onClick={()=>setActive("SOUNDCHECK")}>Soundcheck</button>
    </nav>
    {active==="COLLECTIONS"?<>{collections}</>:active==="RENQ"?<>{renqs}</>:active==="POKEMON"?<section className="profile-pokemon-integrated" data-hub="pokemon"><div className="profile-section-heading"><div><span>IL SUO SPAZIO POKÉMON</span><h2>Pokémon</h2></div></div>{pokemon}</section> :active==="DRAG_RACE"?<section className="profile-drag-race-integrated" data-hub="drag-race">{dragRace}</section>:<section className="profile-soundcheck-integrated" data-hub="soundcheck">{soundcheck}</section>}
  </>;
}
