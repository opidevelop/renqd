import { Buffer } from "node:buffer";
import { zip, escapeXml, columnName } from "@/lib/drag-race/xlsx-writer";

export type RumixWorkbookRow = {
  songCode: string;
  queen: string;
  song: string;
  year: number;
  franchise: string;
  season: string;
  startSeconds: number;
  endSeconds: number;
  lyrics: string;
  verseId: string;
};

const HEADERS = [
  "ID CANZONE",
  "Queen",
  "Canzone",
  "Anno",
  "Franchise",
  "Stagione",
  "Inizio verso",
  "Fine verso",
  "Lyrics verso",
  "ID VERSO",
];

const WIDTHS = [20, 24, 34, 12, 28, 26, 24, 22, 64, 38];

export function createRumixVersesWorkbook(rows: RumixWorkbookRow[] = []) {
  const allRows: Array<Array<string | number>> = [
    HEADERS,
    ...rows.map((row) => [
      row.songCode,
      row.queen,
      row.song,
      row.year,
      row.franchise,
      row.season,
      row.startSeconds,
      row.endSeconds,
      row.lyrics,
      row.verseId,
    ]),
  ];
  const shared: string[] = [];
  const sharedIndex = new Map<string, number>();
  let stringCellCount = 0;
  const sharedIndexOf = (value: string) => {
    stringCellCount += 1;
    const existing = sharedIndex.get(value);
    if (existing !== undefined) return existing;
    const next = shared.length;
    shared.push(value);
    sharedIndex.set(value, next);
    return next;
  };
  const sheetRows = allRows.map((row, rowIndex) => {
    const cells = row.map((value, colIndex) => {
      const ref = `${columnName(colIndex)}${rowIndex + 1}`;
      const style ¶»§q«^