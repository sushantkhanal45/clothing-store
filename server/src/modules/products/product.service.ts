import type { ProductSummary } from "@clothing-store/shared";
import { AppError } from "../../core/errors/app-error.js";
import { publicProductFilter } from "../settings/settings.service.js";
import { toProductSummary } from "./product.mapper.js";
import { Product, type ProductRecord } from "./product.model.js";

/**
 * Every product customers may see, newest first: published, and not demo once the owner has
 * hidden the demo catalogue. (Catalogues are small; pagination comes with large imports.)
 */
export async function listPublicProducts(): Promise<ProductSummary[]> {
  const records = await Product.find(await publicProductFilter())
    .sort({ publishedAt: -1, _id: 1 })
    .lean<ProductRecord[]>();
  return records.map(toProductSummary);
}

export async function getPublicProduct(slug: string): Promise<ProductSummary> {
  const record = await Product.findOne({ slug, ...(await publicProductFilter()) }).lean<ProductRecord>();
  if (!record) throw AppError.notFound("Product not found");
  return toProductSummary(record);
}
