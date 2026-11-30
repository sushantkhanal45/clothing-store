/** App-wide constants that aren't client settings (those live in src/config). */

/** Public site URL, used for absolute links in social previews. Set NEXT_PUBLIC_SITE_URL in production. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Browser storage keys. Changing one resets that data for every shopper. */
export const STORAGE_KEYS = {
  cart: "cart",
  wishlist: "wishlist",
  /** Last placed order, shown on the confirmation page (session storage). */
  lastOrder: "last-order",
} as const;

/** Most units of one variant a shopper can put in the cart. */
export const CART_MAX_QUANTITY = 10;

/** Minimum cards a homepage product section shows before it may repeat products from sections above. */
export const HOMEPAGE_SECTION_MIN_FILL = 4;
