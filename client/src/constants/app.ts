import { MAX_LINE_QUANTITY } from "@clothing-store/shared";

/** App-wide constants that aren't client settings (those live in src/config). */

/**
 * Public site URL, for the sitemap, robots.txt, canonical links and social previews.
 * Set NEXT_PUBLIC_SITE_URL in production: it's built in, so set it before `next build`.
 */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** The Express API, for server-side requests. Browsers use /api/v1 on this site, forwarded by next.config.ts. */
export const API_URL = process.env.API_URL ?? "http://localhost:4000";

/** Cache tags for data fetched from the API (catalog.service.ts, collections.service.ts, store.service.ts). */
export const CACHE_TAGS = {
  products: "products",
  store: "store",
  collections: "collections",
  homepage: "homepage",
} as const;

/** Browser storage keys. Changing one resets that data for every shopper. */
export const STORAGE_KEYS = {
  cart: "cart",
  wishlist: "wishlist",
  /** Last placed order, shown on the confirmation page (session storage). */
  lastOrder: "last-order",
} as const;

/** Most units of one variant a shopper can put in the cart. */
export const CART_MAX_QUANTITY = MAX_LINE_QUANTITY;

/** Minimum cards a homepage product section shows before it may repeat products from sections above. */
export const HOMEPAGE_SECTION_MIN_FILL = 4;
