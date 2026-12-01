"use client";
import {Check} from "lucide-react";
import {FranchiseFlag} from "@/components/drag-race/franchise-flag";
type Franchise={code:string;name:string;region?:string;flag?:string;usage_count?:number};
type Props={franchises:Franchise[];selected:string[];onChange:(next:string[])=>void;mode?:"multiple"|"single"|"one-or-all"};
export function FranchisePicker({franchises,selected,onChange,mode="multiple"}:Props){
 const sortedFranchises=[...franchises].sort((a,b)=>(b.usage_count??0)-(a.usage_count??0)||a.name.localeCompare(b.name));
 const allSelected=franchises.length>0&&franchises.every(franchise=>selected.includes(franchise.code));
 const toggle=(code:string)=>{if(mode==="single"){onChange([code]);return;}onChange(selected.includes(code)?selected.filter(x=>x!==code):[...selected,code]);};
 const selectAll=()=>onChange(franchises.map(x=>x.code));
 const deselectAll=()=>onChange([]);
 return <div className="drag-franchise-picker-wrap">
  {mode!=="single"&&<div className="drag-franchise-picker-toolbar"><button type="button" onClick={selectAll} disabled={allSelected}>Seleziona tutto</button><button type="button" onClick={deselectAll} disabled={selected.length===0}>Deseleziona tutto</button></div>}
  <div className="drag-franchise-picker" role="group" aria-label="Seleziona i franchise">
   {sortedFranchises.map(franchise=>{const isSelected=selected.includes(franchise.code),imagePath="/api/drag-race/franchise-image?code="+encodeURIComponent(franchise.code);return <div className="drag-franchise-picker-item" key={franchise.code}><button type="button" className={"drag-franchise-option"+(isSelected?" is-selected":"")} aria-pressed={isSelected} onClick={()=>toggle(franchise.code)} style={{display:"flex",flexDirection:"column",alignItems:"stretch",padding:0,overflow:"hidden",textAlign:"center"}}><span className="drag-franchise-cover" style={{display:"block",width:"100%",aspectRatio:"16 / 9",overflow:"hidden",flex:"0 0 auto"}}><img src={imagePath} alt="" loading="lazy" decoding="async" style={{display:"block",width:"100%",height:"100%",objectFit:"cover"}}/></span><span className="drag-franchise-option-copy" style={{display:"flex",width:"100%",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:6,padding:"10px 8px 12px",boxSizing:"border-box"}}><strong>{franchise.name}</strong><FranchiseFlag code={franchise.code} flag={franchise.flag} label={"Bandiera "+franchise.name}/></span>{isSelected&&<Check className="drag-franchise-selected-icon" size={17}/>}</button></div>;})}
  </div>
 </div>;
}
