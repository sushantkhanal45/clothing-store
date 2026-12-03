import { describe, expect, it } from "vitest";
import type { AdminProduct } from "./admin-products.js";
import { IMPORT_COLUMNS, colourHexFor, parseCsv, productsToRows, readProductSheet, toCsv, type ImportColumn } from "./product-import.js";

const CATEGORIES = [
  { slug: "men-shirts", name: "Shirts" },
  { slug: "women-ethnic-wear", name: "Ethnic Wear" },
];

/** A CSV with the given columns; each row is a map of column → cell. */
function sheet(rows: Partial<Record<ImportColumn, string | number>>[], columns: readonly string[] = IMPORT_COLUMNS) {
  return toCsv([columns as string[], ...rows.map((row) => columns.map((c) => String(row[c as ImportColumn] ?? "")))]);
}

const shirt = {
  "Product code": "CS-MSH-001",
  Name: "Relaxed Linen Shirt",
  Brand: "Clothing Store",
  Category: "men-shirts",
  "Selling price": 2450,
  "Original price": 2950,
  Status: "Active",
  Description: "A breathable linen shirt.",
  Material: "55% linen, 45% cotton",
  Fit: "Relaxed",
  "Care instructions": "Machine wash cold",
  "Other specs": "Collar: Spread|Pocket: One",
  Details: "Chest pocket|Curved hem",
  Tags: "summer|Linen",
  "New arrival": "Yes",
  "On sale": "No",
  "Image links": "https://example.com/front.jpg|https://example.com/back.jpg",
  "SEO title": "Linen Shirt for Men",
};

describe("parseCsv", () => {
  it("reads quoted cells, doubled quotes, line breaks in cells, CRLF and a byte-order mark", () => {
    expect(parseCsv('﻿a,b,c\r\n1,"two, 2","say ""hi"""\r\n"line\nbreak",,x\r\n')).toEqual([
      ["a", "b", "c"],
      ["1", "two, 2", 'say "hi"'],
      ["line\nbreak", "", "x"],
    ]);
  });

  it("uses semicolons or tabs when the header line does", () => {
    expect(parseCsv("a;b\n1,5;2")).toEqual([["a", "b"], ["1,5", "2"]]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("round-trips through toCsv, keeping formula-like text as text", () => {
    const rows = [["Name", "Note"], ["=SUM(A1)", 'a "quote", and\na line']];
    const csv = toCsv(rows);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(parseCsv(csv)).toEqual([["Name", "Note"], ["'=SUM(A1)", 'a "quote", and\na line']]);
  });
});

describe("readProductSheet", () => {
  it("turns one row per colour and size into a product, with specs, photos per colour and swatches", () => {
    const { products, issues } = readProductSheet(
      sheet([
        { ...shirt, Colour: "Navy", "Colour photo links": "https://example.com/navy.jpg", Size: "M", Stock: 8 },
        { "Product code": "CS-MSH-001", Colour: "Navy", Size: "L", Stock: 5 },
        { "Product code": "CS-MSH-001", Colour: "Off-white", "Colour hex": "f5f2ea", Size: "M", Stock: 0, "Variant SKU": "CS-MSH-001-OW-M" },
      ]),
      CATEGORIES,
    );
    expect(issues).toEqual([]);
    expect(products).toHaveLength(1);
    const [product] = products;
    expect(product!.issues).toEqual([]);
    expect(product!.rows).toEqual([2, 3, 4]);
    expect(product!.input).toMatchObject({
      name: "Relaxed Linen Shirt",
      sku: "CS-MSH-001",
      category: { slug: "men-shirts", name: "Shirts" },
      sellingPrice: 2450,
      originalPrice: 2950,
      availability: "ACTIVE",
      flags: { newArrival: true, bestSeller: false, onSale: false },
      tags: ["summer", "Linen"],
      details: ["Chest pocket", "Curved hem"],
      specs: [
        { label: "Material", value: "55% linen, 45% cotton" },
        { label: "Fit", value: "Relaxed" },
        { label: "Care instructions", value: "Machine wash cold" },
        { label: "Collar", value: "Spread" },
        { label: "Pocket", value: "One" },
      ],
      colours: [
        { name: "Navy", hex: "#1f2a44" },
        { name: "Off-white", hex: "#f5f2ea" },
      ],
      sizes: ["M", "L"],
      variants: [
        { colour: "Navy", size: "M", stock: 8 },
        { colour: "Navy", size: "L", stock: 5 },
        { colour: "Off-white", size: "M", stock: 0, sku: "CS-MSH-001-OW-M" },
      ],
      images: [
        { url: "https://example.com/front.jpg", alt: "Relaxed Linen Shirt" },
        { url: "https://example.com/back.jpg", alt: "Relaxed Linen Shirt" },
        { url: "https://example.com/navy.jpg", alt: "Relaxed Linen Shirt, Navy", colour: "Navy" },
      ],
    });
  });

  it("matches columns by name in any order, skips empty rows and lists unknown columns", () => {
    const csv = toCsv([
      ["Stock", "Size", "Colour", "Selling price*", " category ", "Name", "Product code", "Daraz link"],
      ["4", "S", "White", "Rs. 4,850", "Women-Ethnic-Wear", "Kurta", "P1", "https://daraz.com.np/x"],
      ["", "", "", "", "", "", "", ""],
    ]);
    const { products, ignoredColumns } = readProductSheet(csv, CATEGORIES);
    expect(ignoredColumns).toEqual(["Daraz link"]);
    expect(products[0]!.issues).toEqual([]);
    expect(products[0]!.input).toMatchObject({ sellingPrice: 4850, availability: "DRAFT", colours: [{ name: "White", hex: "#ffffff" }] });
  });

  it("reports missing columns for the whole file", () => {
    const { products, issues } = readProductSheet(sheet([{ "Product code": "P1" }], ["Product code", "Name", "Colour"]), CATEGORIES);
    expect(products).toEqual([]);
    expect(issues[0]!.message).toMatch(/missing these columns: Category, Selling price, Size, Stock/);
  });

  it("reports each problem with its row and column", () => {
    const { products, issues } = readProductSheet(
      sheet([
        { ...shirt, Category: "shirts", "Selling price": "24.50", Status: "Live", "New arrival": "maybe", "Other specs": "Rubber sole", Colour: "Navy", Size: "M", Stock: "-1" },
        { "Product code": "CS-MSH-001", Name: "Another name", Colour: "navy", Size: "M", Stock: 2 },
        { "Product code": "CS-MSH-001", Colour: "Mustard Ochre", Size: "L", Stock: 1, "Colour photo links": "example.com/photo.jpg" },
        { Name: "No code", Colour: "Red", Size: "S", Stock: 1 },
      ]),
      CATEGORIES,
    );
    expect(issues).toEqual([{ row: 5, column: "Product code", message: expect.stringMatching(/Add the product code/) }]);
    const found = products[0]!.issues.map((issue) => `${issue.row} ${issue.column}`);
    expect(found).toEqual(
      expect.arrayContaining([
        "2 Category",
        "2 Selling price",
        "2 Status",
        "2 New arrival",
        "2 Other specs",
        "2 Stock",
        "3 Name",
        "3 Size",
        "4 Colour hex",
        "4 Colour photo links",
      ]),
    );
    expect(products[0]!.issues.find((issue) => issue.column === "Size")!.message).toBe("Navy / M is already on row 2.");
  });

  it("checks the product form's rules and the same variant SKU on two products", () => {
    const { products } = readProductSheet(
      sheet([
        { ...shirt, "Original price": 1000, Colour: "Navy", Size: "M", Stock: 1, "Variant SKU": "SAME" },
        { "Product code": "P2", Name: "Kurta", Category: "women-ethnic-wear", "Selling price": 4850, Colour: "White", Size: "S", Stock: 4, "Variant SKU": "same" },
      ]),
      CATEGORIES,
    );
    expect(products[0]!.issues).toEqual([{ row: 2, column: "Original price", message: "The original price can't be lower than the selling price" }]);
    expect(products[1]!.issues).toEqual([{ row: 3, column: "Variant SKU", message: "Row 2 already uses this variant SKU." }]);
  });
});

describe("colourHexFor", () => {
  it("knows common colour names however they're written", () => {
    expect(colourHexFor("Navy Blue")).toBe("#1f2a44");
    expect(colourHexFor("light-grey")).toBe(colourHexFor("Light Gray"));
    expect(colourHexFor("Mustard Ochre")).toBeUndefined();
  });
});

describe("productsToRows", () => {
  it("writes one row per size and colour that reads back as the same product", () => {
    const { products } = readProductSheet(
      sheet([
        { ...shirt, Colour: "Navy", "Colour photo links": "https://example.com/navy.jpg", Size: "M", Stock: 8 },
        { "Product code": "CS-MSH-001", Colour: "Navy", Size: "L", Stock: 5 },
        { "Product code": "CS-MSH-001", Colour: "White", Size: "M", Stock: 0 },
      ]),
      CATEGORIES,
    );
    const input = products[0]!.input;
    const saved = {
      ...input,
      id: "1",
      slug: "relaxed-linen-shirt",
      sku: "CS-MSH-001",
      categorySlug: "men-shirts",
      categoryName: "Shirts",
      variants: input.variants.map((v, i) => ({ ...v, id: String(i), sku: v.sku ?? `CS-MSH-001-${i}` })),
      source: "CLIENT",
      createdAt: "",
      updatedAt: "",
    } as unknown as AdminProduct;

    const rows = productsToRows([saved]);
    expect(rows).toHaveLength(4);
    const cell = (row: number, column: ImportColumn) => rows[row]![IMPORT_COLUMNS.indexOf(column)];
    expect([cell(1, "Name"), cell(2, "Name"), cell(1, "Status"), cell(1, "Material"), cell(1, "Other specs")]).toEqual([
      "Relaxed Linen Shirt",
      "",
      "Active",
      "55% linen, 45% cotton",
      "Collar: Spread|Pocket: One",
    ]);
    expect([cell(1, "Colour photo links"), cell(2, "Colour photo links"), cell(3, "Colour hex")]).toEqual(["https://example.com/navy.jpg", "", "#FFFFFF"]);

    const again = readProductSheet(toCsv(rows), CATEGORIES).products[0]!;
    expect(again.issues).toEqual([]);
    expect(again.input).toMatchObject({ ...input, variants: input.variants.map((v, i) => ({ ...v, sku: `CS-MSH-001-${i}` })) });
  });
});
