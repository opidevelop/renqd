"use client";
import {useMemo} from "react";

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
  const groups=useMemo(()=>franchises.map(franchise=>({
    franchise,
    seasons:seasons.filter(season=>season.franchise_code===franchise.code)
      .sort((a,b)=>a.season_number-b.season_number||a.name.localeCompare(b.name)),
  })).filter(group=>group.seasons.length>0),[seasons,franchises]);
  const selectedSet=new Set(selected);
  function toggle(id:string){
    if(mode==="single"){onChange(selectedSet.has(id)?[]:[id]);return;}
    onChange(selectedSet.has(id)?selected.filter(item=>item!==id):[...selected,id]);
  }
  function toggleGroup(ids:string[]){
    if(mode==="single")return;
    const allSelected=ids.every(id=>selectedSet.has(id));
    onChange(allSelected?selected.filter(id=>!ids.includes(id)):[...selected,...ids.filter(id=>!selectedSet.has(id))]);
  }
  const allIds=seasons.map(season=>season.id);
  const allSelected=allIds.length>0&&allIds.every(id=>selectedSet.has(id));
  return <div className="drag-season-picker">
    <div className="drag-season-picker-toolbar">
      <span>{selected.length} / {seasons.length} stagioni selezionate</span>
      {mode==="multiple"&&<div>
        <button type="button" onClick={()=>onChange(allIds)}>Tutte</button>
        <button type="button" onClick={()=>onChange([])}>Nessuna</button>
      </div>}
    </div>
    {groups.map(({franchise,seasons:items})=>{
      const ids=items.map(item=>item.id),groupSelected=ids.every(id=>selectedSet.has(id));
      return <section className="drag-season-picker-group" key={franchise.code}>
        <header>
          <strong>{franchise.flag??"🌍"} {franchise.name}</strong>
          {mode==="multiple"&&<button type="button" onClick={()=>toggleGroup(ids)}>{groupSelected?"Deseleziona tutte":"Seleziona tutte"}</button>}
        </header>
        <div className="drag-season-picker-row">
          {items.map(season=>{
            const active=selectedSet.has(season.id);
            return <button type="button" key={season.id} className={"drag-season-picker-card"+(active?" is-selected":"")} aria-pressed={active} onClick={()=>toggle(season.id)}>
              <span className="drag-season-picker-poster"><img src={"/api/drag-race/season-image?id="+encodeURIComponent(season.id)} alt="" loading="lazy"/></span>
              <strong>{season.name}</strong>
              <small>{season.year??("Stagione "+season.season_number)}</small>
            </button>;
          })}
        </div>
      </section>;
    })}
  </div>;
}
