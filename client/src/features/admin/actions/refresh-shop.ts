"use server";

import { updateTag } from "next/cache";
import { CACHE_TAGS } from "@/constants/app";

/**
 * Makes the shop fetch products from the API again on its next page view, instead of
 * waiting up to a minute for the cache. Called after an admin change that affects which
 * products customers see (e.g. hiding the demo products).
 *
 * Like every Server Action this can be called by anyone, but all it does is refresh the
 * product cache from the API, which already decides what's public. No data changes here.
 */
export async function refreshShopProducts(): Promise<void> {
  updateTag(CACHE_TAGS.products);
}
