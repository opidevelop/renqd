"use client";
import {resolveFranchiseFlag} from "@/lib/drag-race/franchise-flags";
type Props={code:string;flag?:string|null;label?:string;className?:string};
export function FranchiseFlag({code,flag,label,className=""}:Props){
 const value=resolveFranchiseFlag(flag,code);
 return <span className={"drag-franchise-flag "+className} data-franchise={code} role="img" aria-label={label??("Bandiera "+code)}>{value}</span>;
}
