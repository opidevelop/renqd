"use client";
type Props={id:string;name:string;src?:string|null;className?:string;imageStyle?:React.CSSProperties};
export function QueenCatalogImage({id,name,src,className,imageStyle}:Props){
 const imagePath="/api/drag-race/queen-image?id="+encodeURIComponent(id);
 return <img className={className} src={src||imagePath} alt={name} loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} style={imageStyle}/>;
}
