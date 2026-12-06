import { departmentSlugOf, MAX_LINE_QUANTITY, type ProductImage, type ProductSummary } from "@clothing-store/shared";
import type { ProductRecord } from "./product.model.js";

/**
 * Database record → the public product shape the storefront renders. With `departments`
 * (slug → name), the product also gets its department's name for the shop's filters.
 */
export function toProductSummary(record: ProductRecord, departments?: Map<string, string>): ProductSummary {
  return {
    id: record._id.toString(),
    slug: record.slug,
    sku: record.sku,
    name: record.name,
    brand: record.brand ?? undefined,
    categorySlug: record.category!.slug,
    categoryName: record.category!.name,
    departmentName: departments?.get(departmentSlugOf(record.category!.slug)),
    sellingPrice: record.sellingPrice,
    originalPrice: record.originalPrice ?? undefined,
    images: record.images.map((image) => stripEmpty(image) as ProductImage),
    colours: record.colours.map(({ name, hex }) => ({ name, hex })),
    sizes: [...record.sizes],
    variants: record.variants.map((variant) => ({
      id: variant._id.toString(),
      sku: variant.sku,
      size: variant.size,
      colour: variant.colour,
      stock: variant.stock,
      price: variant.price ?? undefined,
    })),
    availability: record.availability,
    source: record.source,
    flags: {
      newArrival: record.flags.newArrival,
      bestSeller: record.flags.bestSeller,
      trending: record.flags.trending,
      featured: record.flags.featured,
      onSale: record.flags.onSale || Boolean(record.originalPrice && record.originalPrice > record.sellingPrice),
    },
    tags: [...record.tags],
    colourVideoUrl: record.colourVideoUrl ?? undefined,
    description: record.description,
    specs: (record.specs ?? []).map(({ label, value }) => ({ label, value })),
    details: [...record.details],
    createdAt: (record.publishedAt ?? record.createdAt).toISOString(),
  };
}

/**
 * The most stock the shop is told about for a size and colour: what one order line may hold, so
 * the shop can still offer every quantity a shopper may choose. Above it, the shop only needs to
 * know there's enough; the exact count is the store's business, not its competitors'. Low counts
 * ("Only 2 left") stay exact.
 */
export const PUBLIC_STOCK_LIMIT = MAX_LINE_QUANTITY;

/** The product as shoppers get it (GET /products): stock above PUBLIC_STOCK_LIMIT reads as that limit. The admin gets toProductSummary. */
export function toPublicProduct(record: ProductRecord, departments?: Map<string, string>): ProductSummary {
  const product = toProductSummary(record, departments);
  for (const variant of product.variants) variant.stock = Math.min(variant.stock, PUBLIC_STOCK_LIMIT);
  return product;
}

/** Drops null/undefined fields and empty nested objects (Mongo returns `art: {}` when unset). */
function stripEmpty(value: object): object {
  const out: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(value)) {
    if (field === null || field === undefined) continue;
    if (typeof field === "object" && !Array.isArray(field) && !(field instanceof Date)) {
      const nested = stripEmpty(field);
      if (Object.keys(nested).length > 0) out[key] = nested;
    } else {
      out[key] = field;
    }
  }
  return out;
}
