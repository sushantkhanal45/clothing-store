import type { ProductSummary } from "@clothing-store/shared";
import { AppError } from "../../core/errors/app-error.js";
import { departmentNames } from "../categories/category.service.js";
import { publicProductFilter } from "../settings/settings.service.js";
import { toProductSummary } from "./product.mapper.js";
import { Product, type ProductRecord } from "./product.model.js";

/**
 * Every product customers may see, newest first: published, and from the catalogue the shop
 * shows (the demo products or the store's own, never both; see shopShowsDemoProducts).
 * (Catalogues are small; pagination comes with large imports.)
 */
export async function listPublicProducts(): Promise<ProductSummary[]> {
  const [records, departments] = await Promise.all([
    publicProductFilter().then((filter) => Product.find(filter).sort({ publishedAt: -1, _id: 1 }).lean<ProductRecord[]>()),
    departmentNames(),
  ]);
  return records.map((record) => toProductSummary(record, departments));
}

export async function getPublicProduct(slug: string): Promise<ProductSummary> {
  const [record, departments] = await Promise.all([
    publicProductFilter().then((filter) => Product.findOne({ slug, ...filter }).lean<ProductRecord>()),
    departmentNames(),
  ]);
  if (!record) throw AppError.notFound("Product not found");
  return toProductSummary(record, departments);
}
