"use client";
import {useMemo,useState} from "react";
import {ChevronDown} from "lucide-react";
import {FranchiseFlag} from "@/components/drag-race/franchise-flag";

export type SeasonPickerSeason = {
  id: string;
  franchise_code: string;
  season_number: number;
  name: string;
  year: number | null;
};

export type SeasonPickerFranchise = {
  code: string;
  name: string;
  flag?: string;
};

type Props = {
  seasons: SeasonPickerSeason[];
  franchises: SeasonPickerFranchise[];
  selected: string[];
  onChange: (next: string[]) => void;
  mode?: "single" | "multiple";
};

export function SeasonPicker({seasons,franchises,selected,onChange,mode="multiple"}:Props){
  const [expanded,setExpanded]=useState(false);
  const groups=useMemo(()=>franchises.map(franchise=>({
    franchise,
    seasons:seasons.filter(season=>season.franchise_code===franchise.code)
      .sort((a,b)=>a.season_number-b.season_number||a.name.localeCompare(b.name)),
  })).filter(group=>group.seasons.length>0),[seasons,franchises]);
  const visibleSeasons=groups.flatMap(group=>group.seasons);
  const visibleIds=visibleSeasons.map(season=>season.id);
  const selectedSet=new Set(selected);
  const visibleSelectedCount=visibleIds.filter(id=>selectedSet.has(id)).length;
  function toggle(id:string){
    if(mode==="single"){onChange(selectedSet.has(id)?[]:[id]);return;}
    onChange(selectedSet.has(id)?selected.filter(item=>item!==id):[...selected,id]);
  }
  function toggleGroup(ids:string[]){
    if(mode==="single")return;
    const allSelected=ids.every(id=>selectedSet.has(id));
    onChange(allSelected?selected.filter(id=>!ids.includes(id)):[...selected,...ids.filter(id=>!selectedSet.has(id))]);
  }
  const allSelected=visibleIds.length>0&&visibleIds.every(id=>selectedSet.has(id));
  return <div className="drag-season-picker">
    <button type="button" className="drag-season-picker-open" aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}>
      <span><strong>Seleziona per stagione</strong><small>{visibleSelectedCount} / {visibleSeasons.length} stagioni selezionate</small></span>
      <span className={"drag-season-picker-open-icon"+(expanded?" is-open":"")} aria-hidden="true"><ChevronDown size={20} strokeWidth={2.6}/></span>
    </button>
    {expanded&&<>
      <div className="drag-season-picker-toolbar">
        <span>{visibleSelectedCount} / {visibleSeasons.length} stagioni selezionate</span>
        {mode==="multiple"&&<div>
          <button type="button" onClick={()=>onChange([...new Set([...selected.filter(id=>!visibleIds.includes(id)),...visibleIds])])}>Tutte</button>
          <button type="button" onClick={()=>onChange(selected.filter(id=>!visibleIds.includes(id)))}>Nessuna</button>
        </div>}
      </div>
      {groups.map(({franchise,seasons:items})=>{
        const ids=items.map(item=>item.id),groupSelected=ids.every(id=>selectedSet.has(id));
        return <section className="drag-season-picker-group" key={franchise.code}>
          <header>
            <strong><FranchiseFlag code={franchise.code} flag={franchise.flag} label={"Bandiera "+franchise.name}/> {franchise.name}</strong>
            {mode==="multiple"&&<button type="button" onClick={()=>toggleGroup(ids)}>{groupSelected?"Deseleziona tutte":"Seleziona tutte"}</button>}
          </header>
          <div className="drag-season-picker-row">
            {items.map(season=>{
              const active=selectedSet.has(season.id);
              const nameParts=season.name.split("·").map(part=>part.trim()).filter(Boolean);
              const seasonLabel=nameParts.length>1?nameParts[nameParts.length-1]:"Season "+season.season_number;
              return <button type="button" key={season.id} className={"drag-season-picker-card"+(active?" is-selected":"")} aria-pressed={active} onClick={()=>toggle(season.id)}>
                <span className="drag-season-picker-poster"><img src={"/api/drag-race/season-image?id="+encodeURIComponent(season.id)} alt="" loading="lazy"/></span>
                <strong>{seasonLabel}</strong>
                <FranchiseFlag code={franchise.code} flag={franchise.flag} label={"Bandiera "+franchise.name}/>
              </button>;
            })}
          </div>
        </section>;
      })}
    </>}
  </div>;
}
