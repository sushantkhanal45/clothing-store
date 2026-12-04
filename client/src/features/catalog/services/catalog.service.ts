import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/constants/app";
import type { ProductSource as SectionProductSource } from "@/features/home/models/homepage.model";
import type { SearchItem } from "@/features/search/models/search.model";
import { apiGet } from "@/lib/api";
import { selectBySource } from "../lib/select-products";
import type { ProductSummary } from "../models/product.model";

/** Products customers may see. The API already hides drafts and archived items; this is a guard. */
function isPubliclyVisible(product: ProductSummary) {
  return product.availability !== "DRAFT" && product.availability !== "ARCHIVED";
}

/**
 * The full public catalogue from the API (GET /api/v1/products).
 * Cached and refreshed about once a minute; stock shown can be up to a minute old,
 * which is fine because the API re-checks stock when the order is placed.
 * Admin edits can refresh it immediately with revalidateTag("products").
 *
 * A deploy builds the shop before its own API is running, so during `next build` an API that
 * can't answer means "no products yet" instead of a failed build: product pages then render on
 * their first visit and the cached lists refresh from the live API within a minute. Outside the
 * build, API errors still surface as before. (NEXT_PHASE is read at runtime, not inlined.)
 */
export async function getCatalog(): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.products);
  const { products } = await apiGet<{ products: ProductSummary[] }>("/api/v1/products").catch((error: unknown) => {
    if (process.env.NEXT_PHASE !== "phase-production-build") throw error;
    console.warn(`[build] Couldn't load products from the API, so the shop is built without them: ${error instanceof Error ? error.message : String(error)}`);
    return { products: [] as ProductSummary[] };
  });
  return products.filter(isPubliclyVisible);
}

/** Resolves a product source to products, capped at `limit`. */
export async function getProductsForSource(source: SectionProductSource, limit: number): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.products);
  return selectBySource(await getCatalog(), source).slice(0, limit);
}

/**
 * Compact index for the header's search suggestions. It stays on the server: the browser
 * asks /search/suggestions for the few that match, instead of downloading every product.
 */
export async function getSearchIndex(): Promise<SearchItem[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.products);
  const products = await getCatalog();
  return products.map((product) => ({
    id: product.id,
    slug: product.slug,
    name: product.name,
    categoryName: product.categoryName,
    sellingPrice: product.sellingPrice,
    originalPrice: product.originalPrice,
    image: product.images[0],
    keywords: [...product.tags, ...product.colours.map((colour) => colour.name), product.categorySlug.replace(/-/g, " ")],
    trending: product.flags.trending,
  }));
}

/** The header search's "Trending now": the only products it shows before the shopper types. */
export async function getTrendingSearchItems(limit = 4): Promise<SearchItem[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.products);
  return (await getSearchIndex()).filter((item) => item.trending).slice(0, limit);
}

export async function getProductBySlug(slug: string): Promise<ProductSummary | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.products);
  return (await getCatalog()).find((product) => product.slug === slug) ?? null;
}

export async function listProductSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.products);
  return (await getCatalog()).map((product) => product.slug);
}

/** "You may also like": same category first, then same department, never the product itself. */
export async function getRelatedProducts(product: ProductSummary, limit = 8): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.products);
  const department = product.categorySlug.split("-")[0];
  const others = (await getCatalog()).filter((p) => p.id !== product.id && p.availability !== "OUT_OF_STOCK");
  const sameCategory = others.filter((p) => p.categorySlug === product.categorySlug);
  const sameDepartment = others.filter((p) => p.categorySlug !== product.categorySlug && p.categorySlug.split("-")[0] === department);
  const rest = others.filter((p) => !sameCategory.includes(p) && !sameDepartment.includes(p));
  return [...sameCategory, ...sameDepartment, ...rest].slice(0, limit);
}

export async function getProductsBySlugs(slugs: string[]): Promise<ProductSummary[]> {
  return getProductsForSource({ kind: "manual", productSlugs: slugs }, slugs.length);
}
