export type BrowserWorkbookSheet={name:string;rows:unknown[][]};

type ZipEntry={method:number;compressedSize:number;uncompressedSize:number;localOffset:number};

function columnIndex(reference:string):number{
 const letters=reference.match(/^[A-Z]+/i)?.[0]?.toUpperCase()??"";let value=0;
 for(const char of letters)value=value*26+char.charCodeAt(0)-64;
 return value-1;
}
function parseXml(source:string,label:string):Document{
 const doc=new DOMParser().parseFromString(source,"application/xml");
 if(doc.getElementsByTagName("parsererror").length)throw new Error("Il file Excel contiene XML non valido ("+label+").");
 return doc;
}
async function inflate(bytes:Uint8Array,method:number):Promise<Uint8Array>{
 if(method===0)return bytes;
 if(method!==8)throw new Error("Metodo di compressione XLSX non supportato.");
 if(typeof DecompressionStream==="undefined")throw new Error("Questo browser non supporta la lettura locale dei file Excel compressi. Usa un link Google Sheets condiviso in sola lettura.");
 try{
  const copy=new ArrayBuffer(bytes.byteLength);new Uint8Array(copy).set(bytes);const stream=new Blob([copy]).stream().pipeThrough(new DecompressionStream("deflate-raw" as CompressionFormat));
  return new Uint8Array(await new Response(stream).arrayBuffer());
 }catch{throw new Error("Non è stato possibile decomprimere il workbook nel browser.");}
}
export async function readTrackRecordWorkbookInBrowser(file:File):Promise<BrowserWorkbookSheet[]>{
 if(!file.name.toLowerCase().endsWith(".xlsx"))throw new Error("Seleziona un file Excel .xlsx.");
 if(file.size<100||file.size>250*1024*1024)throw new Error("Il file Excel deve pesare al massimo 250 MB.");
 const bytes=new Uint8Array(await file.arrayBuffer());
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let eocd=-1;
 for(let offset=bytes.length-22;offset>=Math.max(0,bytes.length-65557);offset--){if(view.getUint32(offset,true)===0x06054b50){eocd=offset;break;}}
 if(eocd<0)throw new Error("Il file non è un archivio XLSX valido.");
 const count=view.getUint16(eocd+10,true),directoryOffset=view.getUint32(eocd+16,true);
 const entries=new Map<string,ZipEntry>();let cursor=directoryOffset;
 for(let index=0;index<count;index++){
  if(view.getUint32(cursor,true)!==0x02014b50)throw new Error("Indice ZIP non valido.");
  const method=view.getUint16(cursor+10,true),compressedSize=view.getUint32(cursor+20,true),uncompressedSize=view.getUint32(cursor+24,true);
  const nameLength=view.getUint16(cursor+28,true),extraLength=view.getUint16(cursor+30,true),commentLength=view.getUint16(cursor+32,true),localOffset=view.getUint32(cursor+42,true);
  const name=new TextDecoder().decode(bytes.subarray(cursor+46,cursor+46+nameLength));
  if(name==="xl/workbook.xml"||name==="xl/_rels/workbook.xml.rels"||name==="xl/sharedStrings.xml"||/^xl\/worksheets\/sheet\d+\.xml$/.test(name))entries.set(name,{method,compressedSize,uncompressedSize,localOffset});
  cursor+=46+nameLength+extraLength+commentLength;
 }
 let expanded=0;
 async function read(name:string):Promise<string>{
  const entry=entries.get(name);if(!entry)throw new Error("Il workbook non contiene "+name+".");
  expanded+=entry.uncompressedSize;if(expanded>30*1024*1024)throw new Error("I dati tabellari del workbook superano il limite di 30 MB.");
  const offset=entry.localOffset;if(view.getUint32(offset,true)!==0x04034b50)throw new Error("Contenuto ZIP non valido.");
  const nameLength=view.getUint16(offset+26,true),extraLength=view.getUint16(offset+28,true),dataOffset=offset+30+nameLength+extraLength;
  const compressed=bytes.subarray(dataOffset,dataOffset+entry.compressedSize);
  const content=await inflate(compressed,entry.method);
  if(content.byteLength!==entry.uncompressedSize)throw new Error("Dimensione ZIP non coerente.");
  return new TextDecoder().decode(content);
 }
 const workbook=parseXml(await read("xl/workbook.xml"),"workbook");
 const relationships=parseXml(await read("xl/_rels/workbook.xml.rels"),"relationships");
 const relationshipMap=new Map<string,string>();
 for(const relation of Array.from(relationships.getElementsByTagNameNS("*","Relationship"))){
  const id=relation.getAttribute("Id")??"",target=(relation.getAttribute("Target")??"").replace(/^\//,"");
  relationshipMap.set(id,target.startsWith("xl/")?target:"xl/"+target.replace(/^\.\//,""));
 }
 let sharedStrings:string[]=[];
 if(entries.has("xl/sharedStrings.xml")){
  const shared=parseXml(await read("xl/sharedStrings.xml"),"sharedStrings");
  sharedStrings=Array.from(shared.getElementsByTagNameNS("*","si")).map(item=>Array.from(item.getElementsByTagNameNS("*","t")).map(node=>node.textContent??"").join(""));
 }
 const sheets:BrowserWorkbookSheet[]=[];
 for(const sheet of Array.from(workbook.getElementsByTagNameNS("*","sheet"))){
  const name=sheet.getAttribute("name")??"",relationshipId=sheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id")??sheet.getAttribute("r:id")??"";
  const target=relationshipMap.get(relationshipId);if(!target)throw new Error("Relazione XML mancante per il foglio "+name+".");
  const document=parseXml(await read(target),name);
  const rows=Array.from(document.getElementsByTagNameNS("*","row")).map(rowNode=>{
   const values:unknown[]=[];
   for(const cell of Array.from(rowNode.getElementsByTagNameNS("*","c"))){
    const index=columnIndex(cell.getAttribute("r")??"");if(index<0)continue;
    const type=cell.getAttribute("t")??"";
    const valueNode=cell.getElementsByTagNameNS("*","v")[0];
    let value:unknown=valueNode?.textContent??null;
    if(type==="s"&&value!==null)value=sharedStrings[Number(value)]??"";
    else if(type==="inlineStr")value=Array.from(cell.getElementsByTagNameNS("*","t")).map(node=>node.textContent??"").join("");
    else if(type==="b")value=String(value)==="1";
    else if(typeof value==="string"&&value.trim()!==""&&Number.isFinite(Number(value)))value=Number(value);
    values[index]=value;
   }
   return values;
  });
  sheets.push({name,rows});
 }
 return sheets;
}
