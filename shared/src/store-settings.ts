import { PAYMENT_METHOD_VALUES, type PaymentMethod } from "./checkout.js";
import type { Department } from "./categories.js";
import type { DeliverySettings } from "./delivery.js";
import type { StoreProfile } from "./store-profile.js";

/**
 * CLIENT SETTINGS: business rules the storefront and the API must agree on.
 * Edit here when setting up a new client; both apps pick up the change.
 * (Branding, menus and copy live in client/src/config.)
 *
 * Delivery and payment methods are only the starting values: once the owner changes them
 * in the admin (Settings › Delivery & payment), the saved ones are used instead.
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
  paymentMethods: [...PAYMENT_METHOD_VALUES],
} satisfies { orderPrefix: string; delivery: DeliverySettings; paymentMethods: PaymentMethod[] };

/** Most units of one item a cart line can hold. */
export const MAX_LINE_QUANTITY = 10;

/** GET /api/v1/store: what the shop shows and charges. */
export type PublicStore = {
  /** Saved store details, or null while the shop still uses the defaults from its config files. */
  store: StoreProfile | null;
  /** Delivery fees and times: the saved ones, or the defaults above. */
  delivery: DeliverySettings;
  /** Ways customers may pay, in display order: the saved ones, or all of them. */
  paymentMethods: PaymentMethod[];
  /** Departments and their categories in menu order, hidden ones included (`visible: false`): the saved ones, or DEFAULT_CATEGORIES. */
  categories: Department[];
};
