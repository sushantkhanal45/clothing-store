import { z } from "zod";
import { PRODUCT_AVAILABILITIES, PRODUCT_STATUS_LABELS, productInputSchema, type AdminProduct, type ProductInput } from "./admin-products.js";
import type { MerchandisingFlags, ProductAvailability, ProductImage, ProductSpec } from "./catalog.js";

/*
 * Bulk import and export of products as a spreadsheet (CSV), one row per colour and size.
 * The columns match docs/product-import-template.xlsx. Product details go on a product's
 * first row; rows with the same Product code belong to the same product.
 */

/** Every column, in the template's order. */
export const IMPORT_COLUMNS = [
  "Product code",
  "Name",
  "Brand",
  "Category",
  "Selling price",
  "Original price",
  "Status",
  "Description",
  "Material",
  "Fit",
  "Pattern",
  "Sleeve length",
  "Neckline",
  "Occasion",
  "Care instructions",
  "Size note",
  "Other specs",
  "Details",
  "Tags",
  "New arrival",
  "Bestseller",
  "Trending",
  "Featured",
  "On sale",
  "Image links",
  "Colour video link",
  "SEO title",
  "SEO description",
  "Colour",
  "Colour hex",
  "Colour photo links",
  "Size",
  "Stock",
  "Variant SKU",
] as const;
export type ImportColumn = (typeof IMPORT_COLUMNS)[number];

/** Columns a file must have. */
export const REQUIRED_IMPORT_COLUMNS: ImportColumn[] = ["Product code", "Name", "Category", "Selling price", "Colour", "Size", "Stock"];

/** Each becomes a line of the product's specifications, labelled with the column's name. */
export const SPEC_COLUMNS = ["Material", "Fit", "Pattern", "Sleeve length", "Neckline", "Occasion", "Care instructions", "Size note"] as const satisfies readonly ImportColumn[];

const FLAG_COLUMNS: [ImportColumn, keyof MerchandisingFlags][] = [
  ["New arrival", "newArrival"],
  ["Bestseller", "bestSeller"],
  ["Trending", "trending"],
  ["Featured", "featured"],
  ["On sale", "onSale"],
];

/** Columns about the whole product: read from its first row that fills them. */
const PRODUCT_COLUMNS = IMPORT_COLUMNS.slice(IMPORT_COLUMNS.indexOf("Name"), IMPORT_COLUMNS.indexOf("Colour"));

export const MAX_IMPORT_PRODUCTS = 500;
export const MAX_IMPORT_ROWS = 10_000;

/* ---------- CSV ---------- */

/**
 * Reads CSV text into rows of cells (RFC 4180: quoted cells, "" for a quote, line breaks
 * inside quotes). Drops a leading byte-order mark. The separator is a comma, or a semicolon
 * or tab if the header line uses those instead (Excel in some regions saves with semicolons).
 */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^﻿/, "");
  const headerLine = source.slice(0, Math.max(0, source.search(/\r?\n/)) || source.length);
  const count = (ch: string) => headerLine.split(ch).length - 1;
  const delimiter = [",", ";", "\t"].reduce((best, ch) => (count(ch) > count(best) ? ch : best), ",");

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/**
 * Rows → CSV text that Excel opens as UTF-8 (with a byte-order mark). A cell starting with
 * = + - or @ gets a leading apostrophe so Excel shows it as text instead of running it as a
 * formula; the import takes the apostrophe off again.
 */
export function toCsv(rows: readonly (readonly (string | number)[])[]): string {
  const cell = (value: string | number) => {
    let text = String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return `﻿${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}

/* ---------- Colours ---------- */

/**
 * Swatch colours for common colour names, so the sheet's "Colour hex" can be left blank.
 * Keys are lower case without spaces or hyphens ("Navy Blue" → "navyblue").
 */
const COLOUR_HEX: Record<string, string> = {
  black: "#1a1a1a",
  jetblack: "#0a0a0a",
  white: "#ffffff",
  offwhite: "#f5f2ea",
  ivory: "#fffff0",
  cream: "#f3e9d2",
  beige: "#d9c7a7",
  nude: "#e3bc9a",
  tan: "#c19a6b",
  khaki: "#c3b091",
  camel: "#b5885a",
  brown: "#7b4a2d",
  darkbrown: "#4e2a1e",
  chocolate: "#4e2a1e",
  coffee: "#6f4e37",
  maroon: "#7b1e1e",
  burgundy: "#7a1f2b",
  wine: "#722f37",
  red: "#c62828",
  darkred: "#8b1a1a",
  crimson: "#b0182c",
  rust: "#b7410e",
  orange: "#f57c00",
  peach: "#ffcba4",
  coral: "#f88379",
  pink: "#f4a6c0",
  babypink: "#f8c8d4",
  lightpink: "#f8c8d4",
  hotpink: "#e3378b",
  rose: "#e0607e",
  blush: "#e8b4b8",
  fuchsia: "#c2185b",
  magenta: "#c2185b",
  purple: "#6a1b9a",
  violet: "#7f3fbf",
  lavender: "#b8a1d9",
  lilac: "#c8a2c8",
  mauve: "#b784a7",
  plum: "#673147",
  blue: "#1e5bbf",
  navy: "#1f2a44",
  navyblue: "#1f2a44",
  darkblue: "#1a2f6b",
  royalblue: "#2346b0",
  skyblue: "#87ceeb",
  lightblue: "#a7c7e7",
  babyblue: "#b3d4f0",
  powderblue: "#b0d0e0",
  denim: "#3b5b8c",
  teal: "#00796b",
  turquoise: "#30c5c0",
  aqua: "#5fd3d0",
  mint: "#a8e6cf",
  mintgreen: "#a8e6cf",
  green: "#2e7d32",
  darkgreen: "#1b4d2b",
  lightgreen: "#9ccc65",
  olive: "#6b6b2e",
  olivegreen: "#6b6b2e",
  armygreen: "#4b5320",
  bottlegreen: "#095a3a",
  emerald: "#1b7f5a",
  sage: "#a3b18a",
  lime: "#b5d33d",
  mustard: "#d4a017",
  yellow: "#f6d13a",
  lemon: "#fff176",
  gold: "#c9a227",
  golden: "#c9a227",
  silver: "#c0c0c0",
  grey: "#8e8e8e",
  gray: "#8e8e8e",
  lightgrey: "#cfcfcf",
  lightgray: "#cfcfcf",
  darkgrey: "#4a4a4a",
  darkgray: "#4a4a4a",
  charcoal: "#36454f",
  ash: "#b2b2b2",
};

/** "#1F2A44", "1f2a44" or "#fff" → "#1f2a44"; anything else → undefined. */
function normaliseHex(text: string): string | undefined {
  const hex = text.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(hex)) return `#${hex}`;
  if (/^[0-9a-f]{3}$/.test(hex)) return `#${[...hex].map((c) => c + c).join("")}`;
  return undefined;
}

/** Swatch colour for a common colour name ("Navy Blue" → "#1f2a44"), or undefined. */
export function colourHexFor(name: string): string | undefined {
  return COLOUR_HEX[name.toLowerCase().replace(/[^a-z]/g, "")];
}

/* ---------- Reading a sheet ---------- */

/** A category the import accepts. `department` (e.g. Women) is for the template's Lists sheet. */
export type ImportCategory = { slug: string; name: string; department?: string };

/** A problem with the file, a row or a cell. `row` is the spreadsheet row (the header is row 1). */
export type ImportIssue = { row?: number; column?: ImportColumn; message: string };

/** The rows of one Product code, turned into a product. */
export type ImportProduct = {
  code: string;
  name: string;
  /** Spreadsheet rows of this product (the header is row 1). */
  rows: number[];
  /** Row of each size/colour, in the order of `input.variants`. */
  variantRows: number[];
  /** What would be saved. Only sent for import when `issues` is empty. */
  input: ProductInput;
  issues: ImportIssue[];
};

export type ImportSheet = {
  products: ImportProduct[];
  /** Problems with the file as a whole (missing columns, too many products…). */
  issues: ImportIssue[];
  /** Headers that aren't import columns; their cells are skipped. */
  ignoredColumns: string[];
};

const headerKey = (text: string) => text.replace(/\*/g, "").trim().toLowerCase().replace(/\s+/g, " ");
const COLUMN_BY_KEY = new Map(IMPORT_COLUMNS.map((column) => [headerKey(column), column]));

/** "a|b | c" → ["a", "b", "c"]. */
const list = (text: string, separator: RegExp = /\|/) =>
  text
    .split(separator)
    .map((part) => part.trim())
    .filter(Boolean);

const STATUS_BY_TEXT = new Map<string, ProductAvailability>(
  PRODUCT_AVAILABILITIES.flatMap((status) => [
    [PRODUCT_STATUS_LABELS[status].label.toLowerCase(), status],
    [status.toLowerCase().replace(/_/g, " "), status],
  ]),
);

const YES = new Set(["yes", "y", "true", "1"]);
const NO = new Set(["no", "n", "false", "0"]);

/** "Rs. 2,450", "2450" or "2450.00" → 2450. Not a whole amount → NaN. */
function money(text: string): number {
  const cleaned = text.replace(/^(rs\.?|npr)\s*/i, "").replace(/[,\s]/g, "");
  if (!/^\d+(\.0+)?$/.test(cleaned)) return Number.NaN;
  return Number(cleaned);
}

/**
 * Turns an import file into products, checking each one with the same rules as the product
 * form. Problems are reported by row and column; a product with any problem isn't imported.
 * `categories` are the shop's categories: the Category column takes their codes (slugs).
 * Whether a Product code is already used in the shop is checked by the server.
 */
export function readProductSheet(text: string, categories: readonly ImportCategory[]): ImportSheet {
  const sheet: ImportSheet = { products: [], issues: [], ignoredColumns: [] };
  const rows = parseCsv(text);
  while (rows.at(-1)?.every((cell) => !cell.trim())) rows.pop();
  if (rows.length < 2) {
    sheet.issues.push({ message: rows.length ? "The file has column names but no products." : "The file is empty." });
    return sheet;
  }

  // Columns are matched by name, so their order doesn't matter.
  const index = new Map<ImportColumn, number>();
  (rows[0] ?? []).forEach((header, i) => {
    const column = COLUMN_BY_KEY.get(headerKey(header));
    if (column && !index.has(column)) index.set(column, i);
    else if (column) sheet.issues.push({ column, message: `The “${column}” column appears twice. Keep one.` });
    else if (header.trim()) sheet.ignoredColumns.push(header.trim());
  });
  const missing = REQUIRED_IMPORT_COLUMNS.filter((column) => !index.has(column));
  if (missing.length) {
    sheet.issues.push({ message: `The file is missing ${missing.length === 1 ? "the column" : "these columns"}: ${missing.join(", ")}. Use the column names from the template. Saving from Excel? Open the Products sheet first: a CSV keeps only the sheet that's open.` });
    return sheet;
  }
  if (rows.length - 1 > MAX_IMPORT_ROWS) {
    sheet.issues.push({ message: `The file has ${rows.length - 1} rows. Import up to ${MAX_IMPORT_ROWS.toLocaleString("en-IN")} at a time.` });
    return sheet;
  }

  type Row = { number: number; get: (column: ImportColumn) => string };
  const groups = new Map<string, Row[]>();
  rows.slice(1).forEach((cells, i) => {
    const number = i + 2;
    if (cells.every((cell) => !cell.trim())) return;
    const get = (column: ImportColumn) => {
      const at = index.get(column);
      const value = (at === undefined ? "" : (cells[at] ?? "")).trim();
      return /^'[=+\-@]/.test(value) ? value.slice(1) : value;
    };
    const code = get("Product code");
    if (!code) {
      sheet.issues.push({ row: number, column: "Product code", message: "Add the product code. Every row needs one." });
      return;
    }
    const group = groups.get(code) ?? [];
    group.push({ number, get });
    groups.set(code, group);
  });
  if (groups.size > MAX_IMPORT_PRODUCTS) {
    sheet.issues.push({ message: `The file has ${groups.size} products. Import up to ${MAX_IMPORT_PRODUCTS} at a time: split it into smaller files.` });
    return sheet;
  }

  const categoryBySlug = new Map(categories.map((c) => [c.slug.toLowerCase(), c]));
  const variantSkuRows = new Map<string, number>();

  for (const [code, productRows] of groups) {
    const issues: ImportIssue[] = [];
    const first = productRows[0]!.number;

    /** A product column's value: its first filled cell. A different value further down is a mistake. */
    const productValue = (column: ImportColumn) => {
      let value = "";
      let from = first;
      for (const row of productRows) {
        const cell = row.get(column);
        if (!cell) continue;
        if (!value) {
          value = cell;
          from = row.number;
        } else if (cell !== value) {
          issues.push({ row: row.number, column, message: `Different from row ${from} for the same product. Fill product details on its first row only.` });
        }
      }
      return value;
    };
    const values = Object.fromEntries(PRODUCT_COLUMNS.map((column) => [column, productValue(column)])) as Record<ImportColumn, string>;
    const at = (column: ImportColumn) => productRows.find((row) => row.get(column))?.number ?? first;

    const name = values["Name"];
    if (!name) issues.push({ row: first, column: "Name", message: "Add the product name on the product's first row." });

    const categoryText = values["Category"];
    const category = categoryBySlug.get(categoryText.toLowerCase());
    if (!categoryText) issues.push({ row: first, column: "Category", message: "Add the category code, like men-shirts." });
    else if (!category) issues.push({ row: at("Category"), column: "Category", message: `“${categoryText}” isn't one of the shop's categories. Use a category code from the template's Lists sheet, like men-shirts.` });

    const sellingPrice = values["Selling price"] ? money(values["Selling price"]) : Number.NaN;
    if (!values["Selling price"]) issues.push({ row: first, column: "Selling price", message: "Add the selling price on the product's first row." });
    else if (Number.isNaN(sellingPrice)) issues.push({ row: at("Selling price"), column: "Selling price", message: "Use whole rupees, like 2450." });
    const originalPrice = values["Original price"] ? money(values["Original price"]) : undefined;
    if (originalPrice !== undefined && Number.isNaN(originalPrice)) issues.push({ row: at("Original price"), column: "Original price", message: "Use whole rupees, like 2950." });

    const statusText = values["Status"];
    const availability = statusText ? STATUS_BY_TEXT.get(statusText.toLowerCase()) : "DRAFT";
    if (!availability) issues.push({ row: at("Status"), column: "Status", message: "Use Active, Draft, Coming soon, Out of stock or Archived." });

    const flags: MerchandisingFlags = { newArrival: false, bestSeller: false, trending: false, featured: false, onSale: false };
    for (const [column, flag] of FLAG_COLUMNS) {
      const cell = values[column].toLowerCase();
      if (YES.has(cell)) flags[flag] = true;
      else if (cell && !NO.has(cell)) issues.push({ row: at(column), column, message: "Use Yes or No." });
    }

    const specs: ProductSpec[] = SPEC_COLUMNS.flatMap((column) => (values[column] ? [{ label: column, value: values[column] }] : []));
    for (const part of list(values["Other specs"])) {
      const colon = part.indexOf(":");
      if (colon > 0 && part.slice(colon + 1).trim()) specs.push({ label: part.slice(0, colon).trim(), value: part.slice(colon + 1).trim() });
      else issues.push({ row: at("Other specs"), column: "Other specs", message: `Write each one as Label: value, like “Sole: Rubber” (not “${part}”).` });
    }

    const links = (column: ImportColumn, cell: string, row: number) =>
      list(cell, /[|\s]+/).filter((link) => {
        if (/^https:\/\/[^/\s]+\.[^/\s]+/i.test(link)) return true;
        issues.push({ row, column, message: `“${link.length > 60 ? `${link.slice(0, 57)}…` : link}” isn't a full https:// link.` });
        return false;
      });
    const images: ProductImage[] = links("Image links", values["Image links"], at("Image links")).map((url) => ({ url, alt: name }));

    // Sizes and colours, one row each.
    const colours: { name: string; hex: string }[] = [];
    const colourRows = new Map<string, Row[]>();
    const sizes: string[] = [];
    const variants: NonNullable<ProductInput["variants"]> = [];
    const variantRows: number[] = [];
    const seen = new Map<string, number>();
    for (const row of productRows) {
      const colourText = row.get("Colour");
      const size = row.get("Size");
      const stockText = row.get("Stock");
      if (!colourText) issues.push({ row: row.number, column: "Colour", message: "Add the colour." });
      if (!size) issues.push({ row: row.number, column: "Size", message: "Add the size." });
      const stock = /^\d+(\.0+)?$/.test(stockText) ? Number(stockText) : Number.NaN;
      if (!stockText) issues.push({ row: row.number, column: "Stock", message: "Add the stock (0 if none)." });
      else if (Number.isNaN(stock)) issues.push({ row: row.number, column: "Stock", message: "Use a whole number, 0 or more." });
      if (!colourText || !size) continue;

      // "navy" and "Navy" are the same colour; the first spelling is kept.
      const key = colourText.toLowerCase();
      let colour = colours.find((c) => c.name.toLowerCase() === key)?.name;
      if (!colour) {
        colour = colourText;
        colours.push({ name: colour, hex: "" });
      }
      colourRows.set(key, [...(colourRows.get(key) ?? []), row]);
      if (!sizes.includes(size)) sizes.push(size);

      const pair = `${key}|${size}`;
      const earlier = seen.get(pair);
      if (earlier) {
        issues.push({ row: row.number, column: "Size", message: `${colour} / ${size} is already on row ${earlier}.` });
        continue;
      }
      seen.set(pair, row.number);

      const sku = row.get("Variant SKU") || undefined;
      if (sku) {
        const other = variantSkuRows.get(sku.toUpperCase());
        if (other) issues.push({ row: row.number, column: "Variant SKU", message: `Row ${other} already uses this variant SKU.` });
        else variantSkuRows.set(sku.toUpperCase(), row.number);
      }
      variants.push({ size, colour, stock, sku });
      variantRows.push(row.number);
    }

    // Swatch and photos per colour, from that colour's first row that fills them.
    for (const colour of colours) {
      const rowsOfColour = colourRows.get(colour.name.toLowerCase()) ?? [];
      const colourValue = (column: ImportColumn) => {
        const [firstFilled, ...others] = rowsOfColour.filter((row) => row.get(column));
        if (!firstFilled) return undefined;
        const value = firstFilled.get(column);
        for (const row of others) {
          if (row.get(column) !== value) {
            issues.push({ row: row.number, column, message: `Different from row ${firstFilled.number} for ${colour.name}. Fill it on the colour's first row only.` });
          }
        }
        return { value, row: firstFilled.number };
      };
      const hexCell = colourValue("Colour hex");
      const hex = hexCell ? normaliseHex(hexCell.value) : colourHexFor(colour.name);
      if (hexCell && !hex) issues.push({ row: hexCell.row, column: "Colour hex", message: `Use a colour code like #1F2A44 (not “${hexCell.value}”).` });
      else if (!hex) issues.push({ row: rowsOfColour[0]?.number ?? first, column: "Colour hex", message: `Add a colour code for “${colour.name}”, like #C8A24B. It's only filled in for common colours.` });
      colour.hex = hex ?? "#000000";

      const photos = colourValue("Colour photo links");
      if (photos) for (const url of links("Colour photo links", photos.value, photos.row)) images.push({ url, alt: name ? `${name}, ${colour.name}` : colour.name, colour: colour.name });
    }

    const input: ProductInput = {
      name,
      sku: code,
      brand: values["Brand"],
      category: { slug: category?.slug ?? "", name: category?.name ?? "" },
      sellingPrice,
      originalPrice,
      images,
      colours,
      sizes,
      variants,
      availability: availability ?? "DRAFT",
      flags,
      tags: list(values["Tags"], /[|,]/),
      colourVideoUrl: values["Colour video link"],
      description: values["Description"],
      specs,
      details: list(values["Details"]),
      seo: { title: values["SEO title"], description: values["SEO description"] },
    };

    const product: ImportProduct = { code, name: name || code, rows: productRows.map((row) => row.number), variantRows, input, issues };
    // The product form's rules, for anything not already reported above.
    if (!issues.length) {
      const checked = productInputSchema.safeParse(input);
      if (!checked.success) issues.push(...checked.error.issues.map((issue) => locateIssue(product, issue.path, issue.message)));
    }
    sheet.products.push(product);
  }
  return sheet;
}

/** Where in the sheet a problem with `path` (a product form field) belongs. */
export function locateIssue(product: Pick<ImportProduct, "rows" | "variantRows" | "input">, path: readonly PropertyKey[], message: string): ImportIssue {
  const [field, position, part] = path;
  const first = product.rows[0];
  const i = typeof position === "number" ? position : -1;
  const variantRow = (colour: string) =>
    product.variantRows[product.input.variants.findIndex((v) => v.colour.toLowerCase() === colour.toLowerCase())] ?? first;
  switch (field) {
    case "variants": {
      if (i < 0) return { row: first, column: "Stock", message };
      const column: ImportColumn = part === "sku" ? "Variant SKU" : part === "size" ? "Size" : part === "colour" ? "Colour" : "Stock";
      return { row: product.variantRows[i] ?? first, column, message };
    }
    case "colours": {
      const colour = product.input.colours[i];
      return { row: colour ? variantRow(colour.name) : first, column: part === "hex" ? "Colour hex" : "Colour", message };
    }
    case "images": {
      const image = product.input.images[i];
      return image?.colour ? { row: variantRow(image.colour), column: "Colour photo links", message } : { row: first, column: "Image links", message };
    }
    case "specs": {
      const label = product.input.specs?.[i]?.label;
      const column = SPEC_COLUMNS.find((c) => c === label) ?? "Other specs";
      return { row: first, column, message };
    }
    case "seo":
      return { row: first, column: position === "description" ? "SEO description" : "SEO title", message };
    default:
      return { row: first, column: FIELD_COLUMNS[String(field)], message };
  }
}

const FIELD_COLUMNS: Record<string, ImportColumn | undefined> = {
  name: "Name",
  sku: "Product code",
  brand: "Brand",
  category: "Category",
  sellingPrice: "Selling price",
  originalPrice: "Original price",
  sizes: "Size",
  availability: "Status",
  tags: "Tags",
  colourVideoUrl: "Colour video link",
  description: "Description",
  details: "Details",
};

/* ---------- API ---------- */

/**
 * POST /admin/products/import body: the products read from the sheet, in order. With `dryRun`
 * nothing is saved: the answer says which products could be imported. Each product is checked
 * on its own, so one with problems doesn't stop the others.
 */
export const importProductsSchema = z.object({
  dryRun: z.boolean().default(false),
  products: z.array(z.unknown()).min(1, "No products to import").max(MAX_IMPORT_PRODUCTS, `Up to ${MAX_IMPORT_PRODUCTS} products at a time`),
});
export type ImportProductsInput = z.input<typeof importProductsSchema>;

/** One problem with an imported product; `path` is the product form field, as in a 400 response. */
export type ImportResultIssue = { path: (string | number)[]; message: string };

export type ImportProductsResult = {
  dryRun: boolean;
  /** In the order sent. "ready": would be imported (dry run). */
  results: { status: "ready" | "created" | "failed"; id?: string; issues: ImportResultIssue[] }[];
  created: number;
};

/* ---------- Export ---------- */

/**
 * Products → sheet rows in the import columns (header first): one row per size/colour, product
 * details on each product's first row, the colour's swatch and photos on its first row.
 * The file can be edited and imported as new products (existing Product codes are refused).
 */
export function productsToRows(products: readonly AdminProduct[]): string[][] {
  const rows: string[][] = [[...IMPORT_COLUMNS]];
  const yesNo = (value: boolean) => (value ? "Yes" : "No");
  for (const product of products) {
    const specs = product.specs ?? [];
    const specColumns = new Map<string, string>();
    const otherSpecs: string[] = [];
    for (const spec of specs) {
      const column = SPEC_COLUMNS.find((c) => c.toLowerCase() === spec.label.toLowerCase());
      if (column && !specColumns.has(column)) specColumns.set(column, spec.value);
      else otherSpecs.push(`${spec.label}: ${spec.value}`);
    }
    const linked = (image: ProductImage) => Boolean(image.url);
    const productCells: Partial<Record<ImportColumn, string>> = {
      Name: product.name,
      Brand: product.brand ?? "",
      Category: product.categorySlug,
      "Selling price": String(product.sellingPrice),
      "Original price": product.originalPrice ? String(product.originalPrice) : "",
      Status: PRODUCT_STATUS_LABELS[product.availability].label,
      Description: product.description,
      ...Object.fromEntries(specColumns),
      "Other specs": otherSpecs.join("|"),
      Details: product.details.join("|"),
      Tags: product.tags.join("|"),
      ...Object.fromEntries(FLAG_COLUMNS.map(([column, flag]) => [column, yesNo(product.flags[flag])])),
      "Image links": product.images.filter((image) => linked(image) && !image.colour).map((image) => image.url).join("|"),
      "Colour video link": product.colourVideoUrl ?? "",
      "SEO title": product.seo?.title ?? "",
      "SEO description": product.seo?.description ?? "",
    };
    const coloursDone = new Set<string>();
    product.variants.forEach((variant, i) => {
      const cells: Partial<Record<ImportColumn, string>> = {
        ...(i === 0 ? productCells : {}),
        "Product code": product.sku,
        Colour: variant.colour,
        Size: variant.size,
        Stock: String(variant.stock),
        "Variant SKU": variant.sku,
      };
      const key = variant.colour.toLowerCase();
      if (!coloursDone.has(key)) {
        coloursDone.add(key);
        cells["Colour hex"] = product.colours.find((c) => c.name.toLowerCase() === key)?.hex.toUpperCase() ?? "";
        cells["Colour photo links"] = product.images
          .filter((image) => linked(image) && image.colour?.toLowerCase() === key)
          .map((image) => image.url)
          .join("|");
      }
      rows.push(IMPORT_COLUMNS.map((column) => cells[column] ?? ""));
    });
  }
  return rows;
}

/** Products → CSV for Excel (see `productsToRows`). */
export function productsToCsv(products: readonly AdminProduct[]): string {
  return toCsv(productsToRows(products));
}
