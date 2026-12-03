import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  LOW_STOCK_AT,
  PRODUCT_AVAILABILITIES,
  slugify,
  storeSettings,
  type AdminProduct,
  type AdminProductList,
  type AdminProductSummary,
  type ProductAvailability,
  listProductsQuerySchema,
  productInputSchema,
  updateStockSchema,
} from "@clothing-store/shared";
import mongoose, { isValidObjectId, Types } from "mongoose";
import type { z } from "zod";
import { AppError } from "../../core/errors/app-error.js";
import { toProductSummary } from "./product.mapper.js";
import { Product, type ProductDocument, type ProductRecord } from "./product.model.js";

type ProductInput = z.output<typeof productInputSchema>;
type StockInput = z.output<typeof updateStockSchema>;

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

/** Admin list: every product (drafts and archived too), newest first, with counts per status for the tabs. */
export async function listProducts(query: z.output<typeof listProductsQuerySchema>): Promise<AdminProductList> {
  const search = searchFilter(query.q);
  const status = query.status ? { availability: query.status } : {};
  // The tab counts respect the search and the stock filter; the "Running low" count respects the search and the tab.
  const base = { ...search, ...(query.stock === "low" ? RUNNING_LOW : {}) };
  const filter = { ...base, ...status };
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

/** A slug not used by another product: "linen-shirt", then "linen-shirt-2", … */
async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name) || "product";
  const taken = new Set(
    (await Product.find({ slug: new RegExp(`^${escapeRegex(base)}(-\\d+)?$`) }, { slug: 1 }).lean<{ slug: string }[]>()).map((p) => p.slug),
  );
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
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
  };
}

/** Turns a duplicate-key error (SKU or slug taken) into a message the admin can act on. */
function rethrowDuplicate(error: unknown): never {
  if ((error as { code?: number })?.code === 11000) throw AppError.conflict("That SKU is already used by another product. Use a different one.");
  throw error;
}

const isPublic = (availability: string) => availability === "ACTIVE" || availability === "COMING_SOON" || availability === "OUT_OF_STOCK";

export async function createProduct(input: ProductInput): Promise<AdminProduct> {
  const sku = input.sku ?? newProductSku();
  try {
    const created = await Product.create({
      ...editableFields(input),
      slug: await uniqueSlug(input.name),
      sku,
      source: "CLIENT",
      publishedAt: new Date(),
      variants: input.variants.map((v) => ({ _id: new Types.ObjectId(), sku: `${sku}-${skuPart(v.colour)}-${skuPart(v.size)}`, size: v.size, colour: v.colour, stock: v.stock })),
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
export async function updateProduct(id: string, input: ProductInput): Promise<AdminProduct> {
  return changeProduct(id, (doc) => {
    const wasPublic = isPublic(doc.availability);
    const sku = input.sku ?? doc.sku;
    const variants = input.variants.map((v) => {
      const existing = v.id ? doc.variants.find((current) => current._id.toString() === v.id) : undefined;
      if (existing) return { _id: existing._id, sku: existing.sku, size: v.size, colour: v.colour, stock: nextStock(existing.stock, v.stock, v.stockWas), price: existing.price };
      return { _id: new Types.ObjectId(), sku: `${sku}-${skuPart(v.colour)}-${skuPart(v.size)}`, size: v.size, colour: v.colour, stock: v.stock };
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
