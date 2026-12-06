import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  departmentSlugOf,
  LOW_STOCK_AT,
  PRODUCT_AVAILABILITIES,
  slugify,
  storeSettings,
  type AdminProduct,
  type AdminProductList,
  type AdminProductSummary,
  type ImportProductsResult,
  type ImportResultIssue,
  type ProductAvailability,
  importProductsSchema,
  listProductsQuerySchema,
  productInputSchema,
  productsToCsv,
  updateStockSchema,
} from "@clothing-store/shared";
import mongoose, { isValidObjectId, Types } from "mongoose";
import type { z } from "zod";
import { AppError } from "../../core/errors/app-error.js";
import { productCategoryNames } from "../categories/category.service.js";
import { publicProductFilter } from "../settings/settings.service.js";
import { toProductSummary } from "./product.mapper.js";
import { Product, type ProductDocument, type ProductRecord } from "./product.model.js";

type ProductInput = z.output<typeof productInputSchema>;
type StockInput = z.output<typeof updateStockSchema>;
type ListQuery = z.output<typeof listProductsQuerySchema>;

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function searchFilter(q: string | undefined): Record<string, unknown> {
  if (!q) return {};
  const text = new RegExp(escapeRegex(q), "i");
  return { $or: [{ name: text }, { sku: text }, { "variants.sku": text }] };
}

/** One row of the product list (also the dashboard's restock list). */
export function toAdminSummary(record: ProductRecord): AdminProductSummary {
  const stocks = record.variants.map((variant) => variant.stock);
  return {
    id: record._id.toString(),
    name: record.name,
    slug: record.slug,
    sku: record.sku,
    image: record.images.length ? toProductSummary(record).images[0] : undefined,
    categoryName: record.category!.name,
    sellingPrice: record.sellingPrice,
    originalPrice: record.originalPrice ?? undefined,
    availability: record.availability,
    source: record.source,
    totalStock: stocks.reduce((sum, stock) => sum + stock, 0),
    soldOut: stocks.filter((stock) => stock === 0).length,
    lowStock: stocks.filter((stock) => stock > 0 && stock <= LOW_STOCK_AT).length,
    updatedAt: ((record as { updatedAt?: Date }).updatedAt ?? record.publishedAt ?? new Date()).toISOString(),
  };
}

function toAdminProduct(record: ProductRecord): AdminProduct {
  const seo = record.seo ? { title: record.seo.title ?? undefined, description: record.seo.description ?? undefined } : undefined;
  return { ...toProductSummary(record), seo, updatedAt: toAdminSummary(record).updatedAt };
}

/**
 * The store's own products with a size or colour sold out or at LOW_STOCK_AT or fewer.
 * Demo products are left out: their stock is staged ("only 2 left" on edge sizes), not real.
 * Used by the product list's "Running low" filter and the dashboard, so both always agree.
 */
export const RUNNING_LOW = { source: { $ne: "DEMO" as const }, variants: { $elemMatch: { stock: { $lte: LOW_STOCK_AT } } } };

/** Products in a category, or in any category of a department: "women" covers "women-tops". */
const categoryFilter = (slug: string | undefined) =>
  slug === undefined ? {} : { "category.slug": departmentSlugOf(slug) === slug ? { $regex: `^${escapeRegex(slug)}-` } : slug };

/**
 * The list's filters: search, category and the shop's own filter (`inShop`), then the Running low
 * filter (`base`), then the status tab (`filter`). The shop's filter sits in `$and`, so the status
 * tab narrows it instead of replacing its rule on availability.
 */
function listFilters(query: Pick<ListQuery, "q" | "stock" | "status" | "category">, inShop?: Record<string, unknown>) {
  const search = { ...searchFilter(query.q), ...categoryFilter(query.category), ...(inShop ? { $and: [inShop] } : {}) };
  const status = query.status ? { availability: query.status } : {};
  const base = { ...search, ...(query.stock === "low" ? RUNNING_LOW : {}) };
  return { search, status, base, filter: { ...base, ...status } };
}

/** Admin list: every product (drafts and archived too), newest first, with counts per status for the tabs. */
export async function listProducts(query: ListQuery): Promise<AdminProductList> {
  // The tab counts respect the search and the stock filter; the "Running low" count respects the search and the tab.
  const { search, status, base, filter } = listFilters(query, query.inShop ? await publicProductFilter() : undefined);
  const [records, total, grouped, runningLow] = await Promise.all([
    Product.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * ADMIN_PRODUCTS_PAGE_SIZE)
      .limit(ADMIN_PRODUCTS_PAGE_SIZE)
      .lean<ProductRecord[]>(),
    Product.countDocuments(filter),
    Product.aggregate<{ _id: ProductAvailability; n: number }>([{ $match: base }, { $group: { _id: "$availability", n: { $sum: 1 } } }]),
    Product.countDocuments({ ...search, ...status, ...RUNNING_LOW }),
  ]);
  const counts = Object.fromEntries([...PRODUCT_AVAILABILITIES.map((s) => [s, 0]), ["ALL", 0]]) as AdminProductList["counts"];
  for (const { _id, n } of grouped) {
    counts[_id] = n;
    counts.ALL += n;
  }
  return { products: records.map(toAdminSummary), page: query.page, pageSize: ADMIN_PRODUCTS_PAGE_SIZE, total, counts, runningLow };
}

async function findRecord(id: string): Promise<ProductRecord> {
  const record = isValidObjectId(id) ? await Product.findById(id).lean<ProductRecord>() : null;
  if (!record) throw AppError.notFound("Product not found");
  return record;
}

export async function getProduct(id: string): Promise<AdminProduct> {
  return toAdminProduct(await findRecord(id));
}

const skuPart = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 12) || "X";
const newProductSku = () => `${storeSettings.orderPrefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
/** A new size/colour's stock code: the one given (bulk import), or the product's SKU + colour + size. */
const variantSku = (productSku: string, v: ProductInput["variants"][number]) => v.sku ?? `${productSku}-${skuPart(v.colour)}-${skuPart(v.size)}`;

/**
 * Slugs not used by another product, one per name, in order, from one lookup: "linen-shirt",
 * then "linen-shirt-2", … A name that repeats in the list gets the next number each time.
 */
async function uniqueSlugs(names: string[]): Promise<string[]> {
  const bases = names.map((name) => slugify(name) || "product");
  const patterns = [...new Set(bases)].map((base) => new RegExp(`^${escapeRegex(base)}(-\\d+)?$`));
  const taken = new Set(
    patterns.length ? (await Product.find({ slug: { $in: patterns } }, { slug: 1 }).lean<{ slug: string }[]>()).map((p) => p.slug) : [],
  );
  return bases.map((base) => {
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    taken.add(slug);
    return slug;
  });
}

/** The form's fields as they're stored. Stock and variant ids are handled separately. */
function editableFields(input: ProductInput) {
  return {
    name: input.name,
    brand: input.brand,
    category: input.category,
    sellingPrice: input.sellingPrice,
    originalPrice: input.originalPrice || undefined,
    images: input.images,
    colours: input.colours,
    sizes: input.sizes,
    availability: input.availability,
    flags: input.flags,
    tags: [...new Set(input.tags)],
    colourVideoUrl: input.colourVideoUrl,
    description: input.description,
    details: input.details.filter(Boolean),
    seo: input.seo ?? {},
    specs: input.specs,
  };
}

/** Turns a duplicate-key error (SKU or slug taken) into a message the admin can act on. */
function rethrowDuplicate(error: unknown): never {
  if ((error as { code?: number })?.code === 11000) throw AppError.conflict("That SKU is already used by another product. Use a different one.");
  throw error;
}

const isPublic = (availability: string) => availability === "ACTIVE" || availability === "COMING_SOON" || availability === "OUT_OF_STOCK";

const CATEGORY_GONE = "Choose a category: this one isn't in the shop any more.";

/** The input with its category as the shop has it now (current name), or a 400 on the category box. */
async function inShopCategory(input: ProductInput): Promise<ProductInput> {
  const name = (await productCategoryNames()).get(input.category.slug);
  if (name === undefined) throw new AppError(400, CATEGORY_GONE, "VALIDATION_ERROR", [{ path: ["category"], message: CATEGORY_GONE }]);
  return { ...input, category: { slug: input.category.slug, name } };
}

export async function createProduct(input: ProductInput): Promise<AdminProduct> {
  return saveNewProduct(await inShopCategory(input));
}

/** Creates a product whose category has been checked, at `slug` when the caller has worked it out. */
async function saveNewProduct(input: ProductInput, slug?: string): Promise<AdminProduct> {
  const sku = input.sku ?? newProductSku();
  try {
    const created = await Product.create({
      ...editableFields(input),
      slug: slug ?? (await uniqueSlugs([input.name]))[0],
      sku,
      source: "CLIENT",
      publishedAt: new Date(),
      variants: input.variants.map((v) => ({ _id: new Types.ObjectId(), sku: variantSku(sku, v), size: v.size, colour: v.colour, stock: v.stock })),
    });
    return toAdminProduct(created.toObject() as ProductRecord);
  } catch (error) {
    rethrowDuplicate(error);
  }
}

/**
 * Applies `stock` for each variant as a change from `stockWas` (what the admin's screen
 * showed), so units sold while they were editing aren't added back. Never below zero.
 */
function nextStock(current: number, stock: number, stockWas: number | undefined) {
  return Math.max(0, stockWas === undefined ? stock : current + (stock - stockWas));
}

/** Runs `change` on the product inside a transaction (retried if an order changes it at the same moment). */
async function changeProduct(id: string, change: (doc: ProductDocument) => void): Promise<AdminProduct> {
  if (!isValidObjectId(id)) throw AppError.notFound("Product not found");
  const session = await mongoose.startSession();
  try {
    let saved: ProductDocument | null = null;
    await session.withTransaction(async () => {
      const doc = await Product.findById(id).session(session);
      if (!doc) throw AppError.notFound("Product not found");
      change(doc);
      saved = await doc.save({ session });
    });
    return toAdminProduct((saved as unknown as ProductDocument).toObject() as ProductRecord);
  } catch (error) {
    rethrowDuplicate(error);
  } finally {
    await session.endSession();
  }
}

/** Saves the whole edit form. The slug never changes, so links to the product keep working. */
export async function updateProduct(id: string, raw: ProductInput): Promise<AdminProduct> {
  const input = await inShopCategory(raw);
  return changeProduct(id, (doc) => {
    const wasPublic = isPublic(doc.availability);
    const sku = input.sku ?? doc.sku;
    const variants = input.variants.map((v) => {
      const existing = v.id ? doc.variants.find((current) => current._id.toString() === v.id) : undefined;
      if (existing) return { _id: existing._id, sku: existing.sku, size: v.size, colour: v.colour, stock: nextStock(existing.stock, v.stock, v.stockWas), price: existing.price };
      return { _id: new Types.ObjectId(), sku: variantSku(sku, v), size: v.size, colour: v.colour, stock: v.stock };
    });
    doc.set({ ...editableFields(input), sku, variants });
    // Going live for the first time counts as new, so it sorts under "Newest".
    if (!wasPublic && isPublic(input.availability)) doc.publishedAt = new Date();
  });
}

/** Quick stock edit from the product list. */
export async function updateStock(id: string, input: StockInput): Promise<AdminProduct> {
  return changeProduct(id, (doc) => {
    for (const change of input.variants) {
      const variant = doc.variants.find((v) => v._id.toString() === change.id);
      if (!variant) throw AppError.conflict("This product's sizes or colours changed. Reload and try again.");
      variant.stock = nextStock(variant.stock, change.stock, change.stockWas);
    }
  });
}

/* ---------- Bulk import and export ---------- */

const MAX_EXPORT = 5000;

const toIssue = (issue: { path: PropertyKey[]; message: string }): ImportResultIssue => ({
  path: issue.path.map((part) => (typeof part === "number" ? part : String(part))),
  message: issue.message,
});

/**
 * Bulk import: each product is checked with the product form's rules and must have a Product
 * code (`sku`) the shop doesn't use yet; existing products are never changed. Variant SKUs given
 * in the file must be free too. With `dryRun` nothing is saved. Otherwise the products without
 * problems are created, several at once; their addresses are worked out first, in the file's
 * order, so names that repeat get "-2", "-3" addresses in that order.
 */
export async function importProducts({ dryRun, products }: z.output<typeof importProductsSchema>): Promise<ImportProductsResult> {
  const checked = products.map((raw): { input?: ProductInput; issues: ImportResultIssue[] } => {
    const parsed = productInputSchema.safeParse(raw);
    if (!parsed.success) return { issues: parsed.error.issues.map(toIssue) };
    if (!parsed.data.sku) return { issues: [{ path: ["sku"], message: "Add the product code" }] };
    return { input: parsed.data, issues: [] };
  });

  const inputs = checked.flatMap((c) => (c.input ? [c.input] : []));
  const codes = inputs.map((input) => input.sku!);
  const variantSkus = inputs.flatMap((input) => input.variants.flatMap((v) => (v.sku ? [v.sku] : [])));
  const [takenCodes, takenVariants] = await Promise.all([
    Product.find({ sku: { $in: codes } }, { sku: 1 }).lean<{ sku: string }[]>(),
    variantSkus.length ? Product.find({ "variants.sku": { $in: variantSkus } }, { "variants.sku": 1 }).lean<{ variants: { sku: string }[] }[]>() : [],
  ]);
  const categories = await productCategoryNames();
  const codesInShop = new Set(takenCodes.map((p) => p.sku));
  const variantSkusInShop = new Set(takenVariants.flatMap((p) => p.variants.map((v) => v.sku)));

  // Codes already in the shop, or used by an earlier product in this import.
  const codesInFile = new Set<string>();
  const variantSkusInFile = new Set<string>();
  for (const product of checked) {
    const input = product.input;
    if (!input) continue;
    const code = input.sku!;
    if (codesInShop.has(code)) {
      product.issues.push({ path: ["sku"], message: "A product with this code is already in your shop. An import only adds new products: use a new code, or change the existing product in the admin." });
    } else if (codesInFile.has(code)) {
      product.issues.push({ path: ["sku"], message: "Another product in this import has the same code." });
    }
    codesInFile.add(code);
    const category = categories.get(input.category.slug);
    if (category === undefined) product.issues.push({ path: ["category"], message: "This category isn't in your shop. Choose one from the template's list." });
    else input.category = { slug: input.category.slug, name: category };
    input.variants.forEach((v, i) => {
      if (!v.sku) return;
      if (variantSkusInShop.has(v.sku)) product.issues.push({ path: ["variants", i, "sku"], message: "This variant SKU is already used by a product in your shop." });
      else if (variantSkusInFile.has(v.sku)) product.issues.push({ path: ["variants", i, "sku"], message: "Another product in this import uses this variant SKU." });
      variantSkusInFile.add(v.sku);
    });
  }

  // The products to save, with their slugs worked out in one lookup, in the file's order.
  const toSave = dryRun ? [] : checked.filter((product) => !product.issues.length && product.input);
  const slugs = await uniqueSlugs(toSave.map((product) => product.input!.name));
  const saved = new Map<(typeof checked)[number], ImportResult>();
  await inParallel(toSave, SAVES_AT_ONCE, async (product, i) => {
    try {
      saved.set(product, { status: "created", id: (await saveNewProduct(product.input!, slugs[i])).id, issues: [] });
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      saved.set(product, { status: "failed", issues: [{ path: ["sku"], message: error.message }] });
    }
  });

  const results = checked.map((product): ImportResult => {
    if (product.issues.length || !product.input) return { status: "failed", issues: product.issues };
    return dryRun ? { status: "ready", issues: [] } : saved.get(product)!;
  });
  return { dryRun, results, created: results.filter((result) => result.status === "created").length };
}

type ImportResult = ImportProductsResult["results"][number];

/**
 * How many products an import saves at once. Each save is one call to the database, so saving
 * them one by one took minutes for a few hundred with the database far away; eight at a time is
 * quick, and leaves the database's connections for the shop.
 */
const SAVES_AT_ONCE = 8;

/** Runs `task` for every item, at most `limit` at a time. After an error no more are started, and it's thrown. */
async function inParallel<T>(items: T[], limit: number, task: (item: T, index: number) => Promise<void>): Promise<void> {
  let next = 0;
  let failed = false;
  const worker = async () => {
    while (!failed && next < items.length) {
      const index = next++;
      try {
        await task(items[index]!, index);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

/** CSV of the products the list shows (same search, status and Running low filter), every page, newest first. */
export async function exportProducts(query: Pick<ListQuery, "q" | "stock" | "status">): Promise<string> {
  const records = await Product.find(listFilters(query).filter).sort({ createdAt: -1, _id: -1 }).limit(MAX_EXPORT).lean<ProductRecord[]>();
  return productsToCsv(records.map(toAdminProduct));
}
