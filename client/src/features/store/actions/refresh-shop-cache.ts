"use server";

import { revalidateTag, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { API_URL, CACHE_TAGS } from "@/constants/app";
import type { ShopPart } from "@/lib/shop-sync";

/** The admin's sign-in cookie (server/src/modules/auth/auth.controller.ts). */
const ADMIN_COOKIE = "store_admin_token";

/** How often anyone but the admin may refresh one part, on each server. */
const OTHERS_EVERY_MS = 30_000;
const othersRefreshedAt = new Map<string, number>();

/**
 * Makes the shop load this part from the API again on its next render, instead of waiting
 * up to a minute for the cache. Called by the admin after a change customers can see, then
 * by each shop tab open in that browser (see ShopSync). Called from a tab, it also makes
 * Next.js drop that tab's saved pages, cached parts like the header and product lists
 * included, and re-render the page it's on. (`refresh()` would re-run only uncached data.)
 *
 * Anyone can call a Server Action, and this refresh makes the next page wait for the API, so
 * calling it in a loop would make every page wait. So only the signed-in admin gets it, checked
 * with the API from the admin's cookie. Anyone else (the checkout, after its prices or delivery
 * charges changed) gets a background refresh, at most every 30 seconds per part: pages keep
 * showing what they have while the new data loads.
 */
export async function refreshShopCache(part: ShopPart): Promise<void> {
  // Server Actions accept any input, so only known parts are refreshed.
  if (typeof part !== "string" || !Object.hasOwn(CACHE_TAGS, part)) return;
  const tag = CACHE_TAGS[part];

  if (await signedInAsAdmin()) {
    updateTag(tag);
    return;
  }
  const now = Date.now();
  if (now - (othersRefreshedAt.get(tag) ?? 0) < OTHERS_EVERY_MS) return;
  othersRefreshedAt.set(tag, now);
  revalidateTag(tag, "max");
}

/** True when this request carries the sign-in of an active admin, as the API says. */
async function signedInAsAdmin(): Promise<boolean> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  try {
    const response = await fetch(`${API_URL}/api/v1/admin/auth/me`, {
      headers: { Accept: "application/json", Cookie: `${ADMIN_COOKIE}=${encodeURIComponent(token)}` },
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}
