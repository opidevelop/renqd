import { deflateRawSync, inflateRawSync } from "node:zlib";

type WorkbookAdditions = {
  franchise?: { name: string; imageUrl: string; countryCode?: string; countryName?: string; flagEmoji?: string } | null;
  season: { franchise: string; number: number; posterUrl: string };
  queens: Array<{ name: string; imageUrl: string }>;
};

function unzip(bytes: Uint8Array): Map<string, Buffer> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65_557); offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0) throw new Error("Il workbook non è un archivio XLSX valido.");
  const count = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  const files = new Map<string, Buffer>();
  for (let index = 0; index < count; index++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("Indice ZIP del workbook non valido.");
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith("/")) continue;
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("Contenuto ZIP del workbook non valido.");
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = Buffer.from(bytes.subarray(dataOffset, dataOffset + compressedSize));
    let data: Buffer;
    if (method === 0) data = compressed;
    else if (method === 8) data = inflateRawSync(compressed);
    else throw new Error("Il workbook usa un metodo di compressione non supportato.");
    if (data.length !== uncompressedSize) throw new Error("Dimensione interna del workbook non coerente.");
    files.set(name, data);
  }
  return files;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (-(crc & 1) & 0xedb88320);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function zip(files: Map<string, Buffer>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let localOffset = 0;
  for (const [name, data] of files) {
    const filename = Buffer.from(name, "utf8");
    const compressed = deflateRawSync(data);
    const checksum = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(filename.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, filename, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(filename.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(localOffset, 42);
    centralParts.push(central, filename);
    localOffset += local.length + filename.length + compressed.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.size, 8);
  end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(localOffset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, ...centralParts, end]);
}

function decodeXml(value: string): string {
  return value.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

export function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function sheetPaths(files: Map<string, Buffer>): Map<string, string> {
  const workbook = files.get("xl/workbook.xml")?.toString("utf8");
  const rels = files.get("xl/_rels/workbook.xml.rels")?.toString("utf8");
  if (!workbook || !rels) throw new Error("Il workbook non contiene i metadati dei fogli.");
  const targets = new Map<string, string>();
  for (const match of rels.matchAll(/<Relationship\b([^>]*)\/?\s*>/g)) {
    const attrs = match[1];
    const id = attrs.match(/\bId="([^"]+)"/)?.[1];
    const target = attrs.match(/\bTarget="([^"]+)"/)?.[1];
    if (id && target) targets.set(id, target.startsWith("/") ? target.slice(1) : target.startsWith("xl/") ? target : "xl/" + target.replace(/^\.\//, ""));
  }
  const result = new Map<string, string>();
  for (const match of workbook.matchAll(/<sheet\b([^>]*)\/?\s*>/g)) {
    const attrs = match[1];
    const name = attrs.match(/\bname="([^"]+)"/)?.[1];
    const id = attrs.match(/\br:id="([^"]+)"/)?.[1];
    const target = id ? targets.get(id) : null;
    if (name && target) result.set(decodeXml(name), target);
  }
  return result;
}

export function columnName(index: number): string {
  let value = index + 1;
  let result = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

function ensureFranchiseCountryColumns(xml: string): string {
  const match=xml.match(/<row\b([^>]*\br="1"[^>]*)>([\s\S]*?)<\/row>/);
  if(!match)throw new Error("Il foglio Franchise non contiene la riga delle intestazioni.");
  const content=match[2];
  const existing=new Set([...content.matchAll(/<c\b[^>]*\br="([A-Z]+)1"/g)].map(cell=>cell[1]));
  const style=content.match(/<c\b[^>]*\br="B1"([^>]*)>/)?.[1]?.match(/\bs="(\d+)"/)?.[1];
  const styleAttr=style?` s="${style}"`:"";
  const columns:[string,string][]=[["C1","Codice Paese"],["D1","Paese"],["E1","Bandiera"]];
  const cells=columns.filter(([ref])=>!existing.has(ref.slice(0,-1))).map(([ref,value])=>`<c r="${ref}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`).join("");
  if(!cells)return xml;
  const attrs=match[1].replace(/spans="\d+:\d+"/,'spans="1:5"');
  const row=`<row ${attrs}>${content}${cells}</row>`;
  let updated=xml.replace(match[0],row);
  updated=updated.replace(/(<dimension\b[^>]*\bref=")A1:[A-Z]+(\d+)(")/,'$1A1:E$2$3');
  updated=updated.replace(/(<autoFilter\b[^>]*\bref=")A1:[A-Z]+(\d+)(")/,'$1A1:E$2$3');
  return updated;
}

function appendRows(xml: string, rows: Array<Array<string | number | null>>): string {
  if (!rows.length) return xml;
  const rowMatches = [...xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)];
  const last = rowMatches.at(-1);
  const lastNumber = rowMatches.reduce((max, match) => Math.max(max, Number(match[1].match(/\br="(\d+)"/)?.[1] ?? 0)), 1);
  const styleMap = new Map<string, string>();
  if (last) {
    for (const cell of last[2].matchAll(/<c\b([^>]*)\/?\s*>/g)) {
      const ref = cell[1].match(/\br="([A-Z]+)\d+"/)?.[1];
      const style = cell[1].match(/\bs="(\d+)"/)?.[1];
      if (ref && style) styleMap.set(ref, style);
    }
  }
  const rowAttrs = last?.[1] ?? "";
  const newRows = rows.map((values, index) => {
    const rowNumber = lastNumber + index + 1;
    const attrs = rowAttrs.replace(/\br="\d+"/, `r="${rowNumber}"`).replace(/spans="\d+:\d+"/, `spans="1:${values.length}"`);
    const cells = values.map((value, column) => {
      if (value === null || value === undefined || value === "") return "";
      const ref = columnName(column) + rowNumber;
      const style = styleMap.get(columnName(column));
      const styleAttr = style ? ` s="${style}"` : "";
      if (typeof value === "number") return `<c r="${ref}"${styleAttr}><v>${value}</v></c>`;
      return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    }).join("");
    return `<row ${attrs}>${cells}</row>`;
  }).join("");
  if (!xml.includes("</sheetData>")) throw new Error("Il foglio Excel non contiene sheetData.");
  let updated = xml.replace("</sheetData>", newRows + "</sheetData>");
  const finalRow = lastNumber + rows.length;
  updated = updated.replace(/(<dimension\b[^>]*\bref=")([^"]+)(")/, (_whole, before: string, ref: string, after: string) => {
    const match = ref.match(/^([A-Z]+\d+):([A-Z]+)(\d+)$/);
    if (!match) return before + ref + after;
    return before + match[1] + ":" + match[2] + finalRow + after;
  });
  updated = updated.replace(/(<autoFilter\b[^>]*\bref=")([A-Z]+\d+:[A-Z]+)\d+(")/, (_whole, before: string, start: string, end: string) => before + start + finalRow + end);
  return updated;
}

export function appendDragRaceWorkbookRows(bytes: Uint8Array, additions: WorkbookAdditions): Buffer {
  const files = unzip(bytes);
  const paths = sheetPaths(files);
  const franchisePath = paths.get("Franchise");
  const posterPath = paths.get("Poster");
  const catalogPath = paths.get("Catalogo");
  if (!posterPath || !catalogPath || (additions.franchise && !franchisePath)) {
    throw new Error("Il workbook non contiene tutti i fogli richiesti.");
  }
  const posterXml = files.get(posterPath)?.toString("utf8");
  const catalogXml = files.get(catalogPath)?.toString("utf8");
  if (!posterXml || !catalogXml) throw new Error("Impossibile leggere i fogli del catalogo.");
  if (additions.franchise && franchisePath) {
    const franchiseXml = files.get(franchisePath)?.toString("utf8");
    if (!franchiseXml) throw new Error("Impossibile leggere il foglio Franchise.");
    const withCountryColumns=ensureFranchiseCountryColumns(franchiseXml);
    files.set(franchisePath, Buffer.from(appendRows(withCountryColumns, [[additions.franchise.name, additions.franchise.imageUrl,
      additions.franchise.countryCode??"",additions.franchise.countryName??"International",additions.franchise.flagEmoji??"🌍"]]), "utf8"));
  }
  files.set(posterPath, Buffer.from(appendRows(posterXml, [[additions.season.franchise, additions.season.number, additions.season.posterUrl]]), "utf8"));
  files.set(catalogPath, Buffer.from(appendRows(catalogXml, additions.queens.map(queen => [additions.season.franchise, additions.season.number, queen.name, null, queen.imageUrl])), "utf8"));
  return zip(files);
}
