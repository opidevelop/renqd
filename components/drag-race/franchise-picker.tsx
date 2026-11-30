"use client";
import {Check,Globe2} from "lucide-react";
import {resolveFranchiseFlag} from "@/lib/drag-race/franchise-flags";
type Franchise={code:string;name:string;region?:string;flag?:string;usage_count?:number};
type Props={franchises:Franchise[];selected:string[];onChange:(next:string[])=>void;mode?:"multiple"|"single"|"one-or-all"};
export function FranchisePicker({franchises,selected,onChange,mode="multiple"}:Props){
 const sortedFranchises=[...franchises].sort((a,b)=>(b.usage_count??0)-(a.usage_count??0)||a.name.localeCompare(b.name));
 const allSelected=franchises.length>0&&selected.length===franchises.length;
 const toggle=(code:string)=>{if(mode==="single"||mode==="one-or-all"){onChange([code]);return;}onChange(selected.includes(code)?selected.filter(x=>x!==code):[...selected,code]);};
 const selectAll=()=>{if(mode==="one-or-all"||!allSelected)onChange(franchises.map(x=>x.code));else onChange([]);};
 return <div className="drag-franchise-picker" role="group" aria-label="Seleziona i franchise">
  {mode!=="single"&&<div className="drag-franchise-picker-item"><button type="button" className={"drag-franchise-option drag-franchise-all"+(allSelected?" is-selected":"")} aria-pressed={allSelected} onClick={selectAll}><span className="drag-franchise-cover drag-franchise-cover-all"><Globe2 size={25}/><small>WORLDWIDE</small></span><span className="drag-franchise-option-copy"><strong>{mode==="one-or-all"?"Tutti i franchise":"Seleziona tutti"}</strong></span>{allSelected&&<Check className="drag-franchise-selected-icon" size={17}/>}</button></div>}
  {sortedFranchises.map(franchise=>{const isSelected=selected.includes(franchise.code),imagePath="/api/drag-race/franchise-image?code="+encodeURIComponent(franchise.code),flag=resolveFranchiseFlag(franchise.flag,franchise.code);return <div className="drag-franchise-picker-item" key={franchise.code}><button type="button" className={"drag-franchise-option"+(isSelected?" is-selected":"")} aria-pressed={isSelected} onClick={()=>toggle(franchise.code)} style={{display:"flex",flexDirection:"column",alignItems:"stretch",padding:0,overflow:"hidden",textAlign:"center"}}><span className="drag-franchise-cover" style={{display:"block",width:"100%",aspectRatio:"16 / 9",overflow:"hidden",flex:"0 0 auto"}}><img src={imagePath} alt="" loading="lazy" decoding="async" style={{display:"block",width:"100%",height:"100%",objectFit:"cover"}}/></span><span className="drag-franchise-option-copy" style={{display:"flex",width:"100%",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:6,padding:"10px 8px 12px",boxSizing:"border-box"}}><strong>{franchise.name}</strong><small aria-label={"Bandiera "+franchise.name} style={{fontSize:22,lineHeight:1.2}}>{flag}</small></span>{isSelected&&<Check className="drag-franchise-selected-icon" size={17}/>}</button></div>;})}
 </div>;
}
