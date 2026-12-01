/**
 * Loads the demo catalogue into MongoDB.
 *
 *   npm run seed                 add or update the demo products (matched by slug)
 *   npm run seed -- --reset      delete ALL products first, then load the demos
 *
 * Re-running keeps product and variant ids (matched by slug and SKU), so carts and
 * wishlists in browsers stay valid. Stock is reset to the demo values each time.
 * Refuses to run in production: real stores import their own catalogue.
 */
import type { ProductSummary } from "@clothing-store/shared";
import { Types } from "mongoose";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { env } from "../config/env.js";
import { Product, type ProductRecord } from "../modules/products/product.model.js";
import { demoProducts } from "./demo-products.js";

function toRecord(product: ProductSummary, existing?: ProductRecord) {
  const variantIds = new Map(existing?.variants.map((variant) => [variant.sku, variant._id]) ?? []);
  return {
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    brand: product.brand,
    category: { slug: product.categorySlug, name: product.categoryName },
    sellingPrice: product.sellingPrice,
    originalPrice: product.originalPrice,
    images: product.images,
    colours: product.colours,
    sizes: product.sizes,
    variants: product.variants.map(({ id: _demoId, ...variant }) => ({ ...variant, _id: variantIds.get(variant.sku) ?? new Types.ObjectId() })),
    availability: product.availability,
    source: product.source,
    flags: product.flags,
    tags: product.tags,
    colourVideoUrl: product.colourVideoUrl,
    description: product.description,
    details: product.details,
    publishedAt: new Date(product.createdAt),
  };
}

async function main() {
  if (env.NODE_ENV === "production") throw new Error("The demo seed doesn't run in production.");
  if (!env.MONGODB_URI) throw new Error("Set MONGODB_URI in server/.env first.");

  await connectDatabase(env.MONGODB_URI);
  if (process.argv.includes("--reset")) {
    const { deletedCount } = await Product.deleteMany({});
    console.info(`[seed] removed ${deletedCount} products`);
  }

  let created = 0;
  let updated = 0;
  for (const product of demoProducts) {
    const existing = await Product.findOne({ slug: product.slug }).lean<ProductRecord>();
    if (existing) {
      const record = toRecord(product, existing);
      await Product.findOneAndReplace({ _id: existing._id }, record, { runValidators: true });
      updated++;
    } else {
      await Product.create(toRecord(product));
      created++;
    }
  }
  console.info(`[seed] ${created} created, ${updated} updated (${demoProducts.length} demo products)`);
}

main()
  .catch((error) => {
    console.error("[seed] failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
