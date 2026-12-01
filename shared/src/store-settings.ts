import type { DeliverySettings } from "./delivery.js";

/**
 * CLIENT SETTINGS: business rules the storefront and the API must agree on.
 * Edit here when setting up a new client; both apps pick up the change.
 * (Branding, menus and copy live in client/src/config.)
 */
export const storeSettings = {
  /** Order numbers look like CS-261130-0001 (prefix, date in Nepal time, daily counter). */
  orderPrefix: "CS",
  delivery: {
    insideValleyFee: 100,
    outsideValleyFee: 200,
    freeInsideValleyOver: 3000,
    insideValleyTime: "1 to 2 working days",
    outsideValleyTime: "3 to 5 working days",
  },
} satisfies { orderPrefix: string; delivery: DeliverySettings };

/** Most units of one item a cart line can hold. */
export const MAX_LINE_QUANTITY = 10;
