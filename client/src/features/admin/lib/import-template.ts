import type { ImportCategory } from "@clothing-store/shared";

/**
 * The bulk import's Excel template, with the store's own categories in its Lists sheet and the
 * Products sheet's Category drop-down. The file in public/templates (a copy of
 * docs/product-import-template.xlsx) lists the starting categories only, so one added in the
 * admin wasn't offered.
 *
 * An .xlsx file is a zip of XML files. Only two change: the Lists sheet (the codes) and the
 * Products sheet (where the drop-down's list ends). Every other file is copied as it is. The
 * browser's own CompressionStream does the zip compression, so no zip library is loaded.
 */

/** The Lists sheet: category codes in A, department in B, category in C, from row 2. */
const LISTS_SHEET = "xl/worksheets/sheet4.xml";
/** The Products sheet, whose Category column (D) is a drop-down of the Lists sheet's column A. */
const PRODUCTS_SHEET = "xl/worksheets/sheet2.xml";
/** The template's cell style for list rows. */
const LIST_CELL_STYLE = "2";

export async function templateWithCategories(template: ArrayBuffer, categories: readonly ImportCategory[]): Promise<Blob> {
  if (categories.length === 0) return new Blob([template], { type: XLSX_TYPE });
  const lastRow = categories.length + 1;

  return editZip(template, {
    [LISTS_SHEET]: (xml) => listsWithCategories(xml, categories),
    [PRODUCTS_SHEET]: (xml) => {
      const edited = xml.replace(/(<formula1>=Lists!\$A\$2:\$A\$)\d+(<\/formula1>)/, `$1${lastRow}$2`);
      if (edited === xml) throw new Error("The template's Category drop-down wasn't found");
      return edited;
    },
  });
}

export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** The Lists sheet with columns A to C rewritten from `categories`; the other columns (statuses, Yes/No) kept. */
function listsWithCategories(xml: string, categories: readonly ImportCategory[]): string {
  const sheetData = /<sheetData>([\s\S]*)<\/sheetData>/.exec(xml);
  if (!sheetData) throw new Error("The template's Lists sheet has no rows");

  // Every cell of the sheet, by row: the header row stays, and so do columns D onwards.
  const kept = new Map<number, string[]>();
  for (const [, rowNumber, cells] of sheetData[1]!.matchAll(/<row r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = Number(rowNumber);
    const keep = [...cells!.matchAll(/<c r="([A-Z]+)\d+"[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g)]
      .filter(([, column]) => row === 1 || column!.length > 1 || column! > "C")
      .map(([cell]) => cell);
    if (keep.length > 0) kept.set(row, keep);
  }

  // The starting categories' rows below the store's ones go; rows still holding a status or Yes/No stay.
  const lastRow = Math.max(categories.length + 1, ...kept.keys());
  const rows: string[] = [];
  for (let row = 1; row <= lastRow; row++) {
    const category = row === 1 ? undefined : categories[row - 2];
    const cells = category
      ? [textCell(`A${row}`, category.slug), textCell(`B${row}`, category.department ?? ""), textCell(`C${row}`, category.name)]
      : [];
    const all = [...cells, ...(kept.get(row) ?? [])];
    if (all.length > 0) rows.push(`<row r="${row}">${all.join("")}</row>`);
  }

  return xml
    .replace(sheetData[0], `<sheetData>${rows.join("")}</sheetData>`)
    .replace(/<dimension ref="A1:([A-Z]+)\d+"/, `<dimension ref="A1:$1${lastRow}"`);
}

function textCell(ref: string, text: string): string {
  return `<c r="${ref}" s="${LIST_CELL_STYLE}" t="inlineStr"><is><t>${escapeXml(text)}</t></is></c>`;
}

const escapeXml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]!);

/* ---------- Zip: just enough to change a few text files and copy the rest ---------- */

type Entry = {
  name: string;
  versionMadeBy: number;
  versionNeeded: number;
  flags: number;
  method: number;
  time: number;
  date: number;
  crc: number;
  data: Uint8Array;
  size: number;
  internalAttributes: number;
  externalAttributes: number;
};

/** A copy of the zip `file` with each file named in `edits` replaced by what its function returns. */
async function editZip(file: ArrayBuffer, edits: Record<string, (text: string) => string>): Promise<Blob> {
  const entries = readZip(new Uint8Array(file));
  for (const [name, edit] of Object.entries(edits)) {
    const entry = entries.find((candidate) => candidate.name === name);
    if (!entry) throw new Error(`The template has no ${name}`);
    const text = new TextDecoder().decode(entry.method === 8 ? await inflate(entry.data) : entry.data);
    const bytes = new TextEncoder().encode(edit(text));
    Object.assign(entry, { method: 8, versionNeeded: Math.max(entry.versionNeeded, 20), data: await deflate(bytes), crc: crc32(bytes), size: bytes.length });
  }
  return new Blob([writeZip(entries)], { type: XLSX_TYPE });
}

const CENTRAL_FILE = 0x02014b50;
const LOCAL_FILE = 0x04034b50;
const END_OF_CENTRAL = 0x06054b50;
/** "Sizes and checksum come after the data": every local header written here has them, so it's cleared. */
const DATA_DESCRIPTOR_FLAG = 0x8;

function readZip(bytes: Uint8Array): Entry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== END_OF_CENTRAL) end--;
  if (end < 0) throw new Error("Not a zip file");

  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const entries: Entry[] = [];
  for (let i = 0; i < count; i++) {
    if (view.getUint32(at, true) !== CENTRAL_FILE) throw new Error("Damaged zip file");
    const nameLength = view.getUint16(at + 28, true);
    const localAt = view.getUint32(at + 42, true);
    const compressedSize = view.getUint32(at + 20, true);
    if (view.getUint32(localAt, true) !== LOCAL_FILE) throw new Error("Damaged zip file");
    const dataAt = localAt + 30 + view.getUint16(localAt + 26, true) + view.getUint16(localAt + 28, true);

    entries.push({
      name: new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength)),
      versionMadeBy: view.getUint16(at + 4, true),
      versionNeeded: view.getUint16(at + 6, true),
      flags: view.getUint16(at + 8, true) & ~DATA_DESCRIPTOR_FLAG,
      method: view.getUint16(at + 10, true),
      time: view.getUint16(at + 12, true),
      date: view.getUint16(at + 14, true),
      crc: view.getUint32(at + 16, true),
      data: bytes.subarray(dataAt, dataAt + compressedSize),
      size: view.getUint32(at + 24, true),
      internalAttributes: view.getUint16(at + 36, true),
      externalAttributes: view.getUint32(at + 38, true),
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return entries;
}

function writeZip(entries: Entry[]): Uint8Array<ArrayBuffer> {
  const names = entries.map((entry) => new TextEncoder().encode(entry.name));
  const localSize = entries.reduce((sum, entry, i) => sum + 30 + names[i]!.length + entry.data.length, 0);
  const centralSize = names.reduce((sum, name) => sum + 46 + name.length, 0);
  const out = new Uint8Array(localSize + centralSize + 22);
  const view = new DataView(out.buffer);

  // Fields shared by a file's local header (from `at + 4`) and its central entry (from `at + 6`).
  const common = (at: number, entry: Entry, i: number) => {
    view.setUint16(at, entry.versionNeeded, true);
    view.setUint16(at + 2, entry.flags, true);
    view.setUint16(at + 4, entry.method, true);
    view.setUint16(at + 6, entry.time, true);
    view.setUint16(at + 8, entry.date, true);
    view.setUint32(at + 10, entry.crc, true);
    view.setUint32(at + 14, entry.data.length, true);
    view.setUint32(at + 18, entry.size, true);
    view.setUint16(at + 22, names[i]!.length, true);
  };

  const offsets: number[] = [];
  let at = 0;
  entries.forEach((entry, i) => {
    offsets.push(at);
    view.setUint32(at, LOCAL_FILE, true);
    common(at + 4, entry, i);
    out.set(names[i]!, at + 30);
    out.set(entry.data, at + 30 + names[i]!.length);
    at += 30 + names[i]!.length + entry.data.length;
  });

  const centralAt = at;
  entries.forEach((entry, i) => {
    view.setUint32(at, CENTRAL_FILE, true);
    view.setUint16(at + 4, entry.versionMadeBy, true);
    common(at + 6, entry, i);
    view.setUint16(at + 36, entry.internalAttributes, true);
    view.setUint32(at + 38, entry.externalAttributes, true);
    view.setUint32(at + 42, offsets[i]!, true);
    out.set(names[i]!, at + 46);
    at += 46 + names[i]!.length;
  });

  view.setUint32(at, END_OF_CENTRAL, true);
  view.setUint16(at + 8, entries.length, true);
  view.setUint16(at + 10, entries.length, true);
  view.setUint32(at + 12, at - centralAt, true);
  view.setUint32(at + 16, centralAt, true);
  return out;
}

const inflate = (data: Uint8Array) => through(data, new DecompressionStream("deflate-raw"));
const deflate = (data: Uint8Array) => through(data, new CompressionStream("deflate-raw"));

async function through(data: Uint8Array, stream: ReadableWritablePair<Uint8Array, BufferSource>): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(stream)).arrayBuffer());
}

let crcTable: Uint32Array | undefined;
function crc32(bytes: Uint8Array): number {
  crcTable ??= Uint32Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
