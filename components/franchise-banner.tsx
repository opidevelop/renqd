import type { CSSProperties, ReactNode } from "react";
type BannerCharacter = { src: string; alt?: string };
type FranchiseBannerProps = { theme: "pokemon" | "drag"; background: string; title: ReactNode; description: string; characters?: BannerCharacter[]; eyebrow?: string; detail?: string };
export function FranchiseBanner({ theme, background, title, description, characters = [], eyebrow, detail }: FranchiseBannerProps) {
 const style = { "--rq-franchise-banner-bg": `url("${background}")` } as CSSProperties;
 return <section className={`rq-franchise-banner rq-franchise-banner--${theme}`} style={style}>
  <div className="rq-franchise-banner__copy">{eyebrow&&<span className="rq-franchise-banner__eyebrow">{eyebrow}</span>}<h1>{title}</h1><p>{description}</p>{detail&&<small className="rq-franchise-banner__detail">{detail}</small>}</div>
  {characters.map((character,index)=><img key={character.src} className={`rq-franchise-banner__character rq-franchise-banner__character--${index+1}`} src={character.src} alt={character.alt??""} aria-hidden={character.alt?undefined:true} decoding="async" fetchPriority="high"/>)}
 </section>;
}
