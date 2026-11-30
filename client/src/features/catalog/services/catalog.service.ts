import "server-only";
import { demoProducts } from "@/data/demo/products";
import type { ProductSource as SectionProductSource } from "@/features/home/models/homepage.model";
import type { ProductSummary } from "../models/product.model";

/** Products customers may see: drafts and archived items never leave the backend. */
function isPubliclyVisible(product: ProductSummary) {
  return product.availability !== "DRAFT" && product.availability !== "ARCHIVED";
}

async function getProducts(): Promise<ProductSummary[]> {
  "use cache";
  return demoProducts.filter(isPubliclyVisible);
}

/** Resolves a homepage section's product source to products, capped at `limit`. */
export async function getProductsForSource(source: SectionProductSource, limit: number): Promise<ProductSummary[]> {
  "use cache";
  const products = await getProducts();
  let selected: ProductSummary[];
  switch (source.kind) {
    case "flag":
      selected = products.filter((product) => product.flags[source.flag]);
      break;
    case "manual":
      selected = source.productIds
        .map((id) => products.find((product) => product.id === id))
        .filter((product): product is ProductSummary => Boolean(product));
      break;
    case "collection":
      selected = []; // Collections arrive with the catalogue API.
      break;
  }
  return selected.slice(0, limit);
}

export async function getProductsByIds(ids: string[]): Promise<ProductSummary[]> {
  return getProductsForSource({ kind: "manual", productIds: ids }, ids.length);
}
