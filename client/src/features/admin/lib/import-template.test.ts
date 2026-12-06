import { readFileSync } from "node:fs";
import { crc32, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { templateWithCategories } from "./import-template";

const TEMPLATE = readFileSync(new URL("../../../../public/templates/product-import-template.xlsx", import.meta.url));
const template = () => TEMPLATE.buffer.slice(TEMPLATE.byteOffset, TEMPLATE.byteOffset + TEMPLATE.byteLength) as ArrayBuffer;

/** Every file in a zip, read with Node's zlib (not the code under test), each checked against its CRC. */
function unzip(zip: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let at = zip.readUInt32LE(end + 16);
  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    const [method, crc, size, nameLength] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 16), zip.readUInt32LE(at + 20), zip.readUInt16LE(at + 28)];
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength);
    const local = zip.readUInt32LE(at + 42);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data = zip.subarray(start, start + size);
    const content = method === 8 ? inflateRawSync(data) : data;
    expect(crc32(content), name).toBe(crc);
    files.set(name, content);
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return files;
}

/** The Lists sheet's text cells, as { A2: "women-tops", ... }. */
function cells(xml: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [, ref, text] of xml.matchAll(/<c r="([A-Z]+\d+)"[^>]*><is><t>([^<]*)<\/t><\/is><\/c>/g)) out[ref!] = text!;
  return out;
}

const STORE_CATEGORIES = [
  { slug: "women-tops", name: "Tops", department: "Women" },
  { slug: "men-jackets", name: "Jackets & Coats", department: "Men" },
  { slug: "kids-school-wear", name: "School wear", department: "Kids" },
];

describe("the import template, with the store's categories", () => {
  it("lists the store's categories in the Lists sheet, and keeps the statuses and Yes/No", async () => {
    const files = unzip(Buffer.from(await (await templateWithCategories(template(), STORE_CATEGORIES)).arrayBuffer()));
    const lists = files.get("xl/worksheets/sheet4.xml")!.toString("utf8");

    expect(cells(lists)).toEqual({
      A1: "Category code", B1: "Department", C1: "Category", E1: "Status", F1: "Yes / No",
      A2: "women-tops", B2: "Women", C2: "Tops", E2: "Active", F2: "Yes",
      A3: "men-jackets", B3: "Men", C3: "Jackets &amp; Coats", E3: "Draft", F3: "No",
      A4: "kids-school-wear", B4: "Kids", C4: "School wear", E4: "Coming soon",
      E5: "Out of stock",
      E6: "Archived",
    });
    expect(lists).toContain('<dimension ref="A1:F6"');
  });

  it("points the Category drop-down at exactly those categories", async () => {
    const files = unzip(Buffer.from(await (await templateWithCategories(template(), STORE_CATEGORIES)).arrayBuffer()));
    const products = files.get("xl/worksheets/sheet2.xml")!.toString("utf8");
    expect(products).toContain("<formula1>=Lists!$A$2:$A$4</formula1>");
    // The other drop-downs still point where they did.
    expect(products).toContain("<formula1>=Lists!$E$2:$E$6</formula1>");
    expect(products).toContain("<formula1>=Lists!$F$2:$F$3</formula1>");
  });

  it("takes as many categories as the store has, past the template's 36", async () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ slug: `women-style-${i + 1}`, name: `Style ${i + 1}`, department: "Women" }));
    const files = unzip(Buffer.from(await (await templateWithCategories(template(), many)).arrayBuffer()));
    expect(cells(files.get("xl/worksheets/sheet4.xml")!.toString("utf8")).A61).toBe("women-style-60");
    expect(files.get("xl/worksheets/sheet2.xml")!.toString("utf8")).toContain("<formula1>=Lists!$A$2:$A$61</formula1>");
  });

  it("leaves every other part of the file as it was", async () => {
    const before = unzip(TEMPLATE);
    const after = unzip(Buffer.from(await (await templateWithCategories(template(), STORE_CATEGORIES)).arrayBuffer()));
    expect([...after.keys()]).toEqual([...before.keys()]);
    for (const [name, content] of before) {
      if (name === "xl/worksheets/sheet2.xml" || name === "xl/worksheets/sheet4.xml") continue;
      expect(after.get(name)!.equals(content), name).toBe(true);
    }
    // Only the drop-down's end changed in the Products sheet.
    expect(after.get("xl/worksheets/sheet2.xml")!.toString("utf8")).toBe(
      before.get("xl/worksheets/sheet2.xml")!.toString("utf8").replace("=Lists!$A$2:$A$37", "=Lists!$A$2:$A$4"),
    );
  });

  it("is the template as it is when there are no categories", async () => {
    const file = await templateWithCategories(template(), []);
    expect(Buffer.from(await file.arrayBuffer()).equals(TEMPLATE)).toBe(true);
  });
});
