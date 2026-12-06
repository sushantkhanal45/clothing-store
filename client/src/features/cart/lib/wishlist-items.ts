import type { CardProduct } from "@/features/catalog/lib/card-product";

/** The most saved products one request returns. */
export const MAX_WISHLIST_IDS = 100;

/** What GET /wishlist/items answers (app/(store)/wishlist/items/route.ts): what their cards show. */
export type WishlistItems = { products: CardProduct[] };

/** The saved products the shop still shows, in the order of `ids`, from GET /wishlist/items. */
export async function fetchSavedProducts(ids: string[], signal?: AbortSignal): Promise<CardProduct[]> {
  const response = await fetch(`/wishlist/items?ids=${encodeURIComponent(ids.slice(0, MAX_WISHLIST_IDS).join(","))}`, { signal });
  if (!response.ok) throw new Error(`Saved pieces: ${response.status}`);
  return ((await response.json()) as WishlistItems).products;
}
