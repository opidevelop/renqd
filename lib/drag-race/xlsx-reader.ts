import { inflateRawSync } from "node:zlib";


function readZipEntries(bytes: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65_557); offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0) throw new Error("Il file non è un archivio XLSX valido.");
  const count = view.getUint16(eocd + 10, true);
  const directoryOffset = view.getUint32(eocd + 16, true);
  const entries = new Map<string, Uint8Array>();
  let cursor = directoryOffset;
  let totalExpanded = 0;
  for (let index = 0; index < count; index++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("Indice ZIP non valido.");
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
    const needed = name === "xl/workbook.xml" || name === "xl/_rels/workbook.xml.rels" || name === "xl/sharedStrings.xml" || /^xl\\/worksheets\\/sheet\\d+\\.xml$/.test(name);
    if (!needed) continue;
    totalExpanded += uncompressedSize;
    if (totalExpanded > 20 * 1024 * 1024) throw new Error("Il workbook supera il limite di decompressione consentito.");
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("Contenuto ZIP non valido.");
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.subarray(dataOffset, dataOffset + compressedSize);
    let content: Uint8Array;
    if (method === 0) content = compressed.slice();
    else if (method === 8) content = inflateRawSync(compressed);
    else throw new Error("Metodo di compressione XLSX non supportato.");
    if (content.byteLength !== uncompressedSize) throw new Error("Dimensione ZIP non coerente.");
    entries.set(name, content);
  }
  return entries;
}

function decodeXml(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity, code: string) => {
    if (code[0] === "#") {
      const numeric = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(numeric) ? String.fromCodePoint(numeric) : entity;
    }
    return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" } as Record<string, string>)[code.toLowerCase()] ?? entity;
  });
}

function attr(tag: string, name: string): string {
  const match = tag.match(new RegExp(`(?:^|\\s)${name.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}="([^"]*)"`));
  return match ? decodeXml(match[1]) : "";
}

function columnIndex(reference: string): number {
  const letters = reference.match(/^[A-Z]+/i)?.[0]?.toUpperCase() ?? "";
  let result = 0;
  for (const char of letters) result = result * 26 + char.charCodeAt(0) - 64;
  return result - 1;
}

function xmlEntries(xml: string, tag: string): string[] {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\\\$&");
  return [...xml.matchAll(new RegExp(`<${escaped}\\b[^>]*>([\\s\\S]*?)</${escaped}>`, "g"))].map((match) => match[1]);
}

export type WorkbookSheet = { name: string; rows: unknown[][] };

export function readDragRaceWorkbook(bytes: Uint8Array): WorkbookSheet[] {
  const files = readZipEntries(bytes);
  const read = (path: string) => {
    const file = files.get(path);
    if (!file) throw new Error(`Il file Excel non contiene ${path}.`);
    return new TextDecoder().decode(file);
  };

  const workbookXml = read("xl/workbook.xml");
  const relationshipsXml = read("xl/_rels/workbook.xml.rels");
  const relationshipMap = new Map<string, string>();
  for (const tag of relationshipsXml.matchAll(/<Relationship\b[^>]*\/?\s*>/g)) {
    const id = attr(tag[0], "Id");
    const target = attr(tag[0], "Target").replace(/^\//, "");
    relationshipMap.set(id, target.startsWith("xl/") ? target : `xl/${target.replace(/^\.\//, "")}`);
  }

  const sharedStrings = files.has("xl/sharedStrings.xml")
    ? xmlEntries(read("xl/sharedStrings.xml"), "si").map((item) =>
        [...item.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((match) => decodeXml(match[1])).join("")
      )
    : [];

  return [...workbookXml.matchAll(/<sheet\b[^>]*\/?\s*>/g)].map((sheetTag) => {
    const name = attr(sheetTag[0], "name");
    const relationshipId = attr(sheetTag[0], "r:id");
    const path = relationshipMap.get(relationshipId);
    if (!path) throw new Error(`Relazione XML mancante per il foglio ${name}.`);
    const sheetXml = read(path);
    const rows = xmlEntries(sheetXml, "row").map((rowXml) => {
      const values: unknown[] = [];
      for (const cellTag of rowXml.matchAll(/<c\b[^>]*>([\s\S]*?)<\/c>|<c\b[^>]*\/>/g)) {
        const fullTag = cellTag[0];
        const cellBody = cellTag[1] ?? "";
        const reference = attr(fullTag, "r");
        const index = columnIndex(reference);
        if (index < 0) continue;
        const type = attr(fullTag, "t");
        const valueMatch = cellBody.match(/<v>([\s\S]*?)<\/v>/);
        let value: unknown = valueMatch ? decodeXml(valueMatch[1]) : null;
        if (type === "s" && value != null) value = sharedStrings[Number(value)] ?? "";
        else if (type === "inlineStr") {
          value = [...cellBody.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((match) => decodeXml(match[1])).join("");
        } else if (type === "b") value = String(value) === "1";
        else if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) value = Number(value);
        values[index] = value;
      }
      return values;
    });
    return { name, rows };
  });
}

export function normalizeCatalogImageUrl(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const value = input.trim();
  if (!value) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const match = value.match(/\.(?:jpe?g|png|webp|gif|avif)(?=$|[/?#])/i);
  if (match) return value.slice(0, match.index! + match[0].length);
  return value;
}

export function normalizeCatalogName(value: unknown): string {
  return String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("it");
}

