"use client";
import type {ReactNode,CSSProperties} from "react";
import {BannerArtImage,useBannerArtEditor} from "@/components/banner-art-editor";
type Character={src:string;alt?:string};
type Props={bannerId:string;theme:"pokemon"|"drag";background:string;title:ReactNode;description:string;characters?:Character[];eyebrow?:string;detail?:string};
export function FranchiseBanner({bannerId,theme,background,title,description,characters=[],eyebrow,detail}:Props){
 const editor=useBannerArtEditor();
 const meta=editor?.meta(bannerId)??{};
 const segments=meta.segments?.length?meta.segments:null;
 const text=reactNodeText(title);
 const copyStyle={"--rq-franchise-text-x":(meta.textX??0)+"%","--rq-franchise-text-y":(meta.textY??0)+"%"} as CSSProperties;
 const bannerStyle={"--rq-franchise-banner-bg":`url("${meta.backgroundImage||background}")`,"--rq-franchise-banner-color":meta.backgroundColor||"transparent"} as CSSProperties;
 return <section className={`rq-franchise-banner rq-franchise-banner--${theme}`} style={bannerStyle} data-banner-id={bannerId}>
  <div className="rq-franchise-banner__copy" style={copyStyle}>
   {eyebrow&&<span className="rq-franchise-banner__eyebrow">{eyebrow}</span>}
   <h1>{segments?segments.map((segment,index)=><span key={index} style={{color:segment.color||"inherit",whiteSpace:"pre-wrap"}}>{segment.text}</span>):title}</h1>
   <p>{meta.subtitle??description}</p>{detail&&<small className="rq-franchise-banner__detail">{detail}</small>}
  </div>
  {editor?.canEdit&&<button type="button" className="rq-franchise-banner-edit" onClick={()=>editor.open({id:bannerId,slot:0,src:"",kind:"banner",background,defaultText:text})} aria-label="Modifica sfondo e testo banner"><span aria-hidden="true">✎</span> Modifica banner</button>}
  {characters.map((character,index)=><BannerArtImage key={bannerId+"-"+(index+1)} bannerId={bannerId} slot={index+1} className={`rq-franchise-banner__character rq-franchise-banner__character--${index+1}`} src={character.src} alt={character.alt??""}/>)}
 </section>;
}
function reactNodeText(value:ReactNode):string{
 if(typeof value==="string"||typeof value==="number")return String(value);
 if(Array.isArray(value))return value.map(reactNodeText).join("");
 if(value&&typeof value==="object"&&"props" in value)return reactNodeText((value as {props:{children?:ReactNode}}).props.children);
 return "";
}
