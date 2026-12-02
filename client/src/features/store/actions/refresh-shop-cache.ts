"use server";

import { updateTag } from "next/cache";
import { CACHE_TAGS } from "@/constants/app";
import type { ShopPart } from "@/lib/shop-sync";

/**
 * Makes the shop load this part from the API again on its next render, instead of waiting
 * up to a minute for the cache. Called by the admin after a change customers can see, then
 * by each shop tab open in that browser (see ShopSync). Called from a tab, it also makes
 * Next.js drop that tab's saved pages, cached parts like the header and product lists
 * included, and re-render the page it's on. (`refresh()` would re-run only uncached data.)
 *
 * Like every Server Action this can be called by anyone, but all it does is refresh a cache
 * from the API, which already decides what's public. No data changes here.
 */
export async function refreshShopCache(part: ShopPart): Promise<void> {
  // Server Actions accept any input, so only known parts are refreshed.
  if (typeof part !== "string" || !Object.hasOwn(CACHE_TAGS, part)) return;
  updateTag(CACHE_TAGS[part]);
}
