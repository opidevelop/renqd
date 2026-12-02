"use client";
import type {ReactNode,CSSProperties} from "react";
import {BannerArtImage} from "@/components/banner-art-editor";
type Character={src:string;alt?:string};
type Props={bannerId:string;theme:"pokemon"|"drag";background:string;title:ReactNode;description:string;characters?:Character[];eyebrow?:string;detail?:string};
export function FranchiseBanner({bannerId,theme,background,title,description,characters=[],eyebrow,detail}:Props){return <section className={`rq-franchise-banner rq-franchise-banner--${theme}`} style={{"--rq-franchise-banner-bg":`url("${background}")`} as CSSProperties} data-banner-id={bannerId}><div className="rq-franchise-banner__copy">{eyebrow&&<span className="rq-franchise-banner__eyebrow">{eyebrow}</span>}<h1>{title}</h1><p>{description}</p>{detail&&<small className="rq-franchise-banner__detail">{detail}</small>}</div>{characters.map((character,index)=><BannerArtImage key={bannerId+"-"+(index+1)} bannerId={bannerId} slot={index+1} className={`rq-franchise-banner__character rq-franchise-banner__character--${index+1}`} src={character.src} alt={character.alt??""}/>)}</section>;}
