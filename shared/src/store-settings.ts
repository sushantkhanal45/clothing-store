import { PAYMENT_METHOD_VALUES, type PaymentMethod } from "./payment-methods.js";
import type { CustomAnnouncement } from "./announcements.js";
import type { Department } from "./categories.js";
import type { DeliverySettings } from "./delivery.js";
import type { StoreProfile } from "./store-profile.js";

/**
 * CLIENT SETTINGS: business rules the storefront and the API must agree on.
 * Edit here when setting up a new client; both apps pick up the change.
 * (Branding, menus and copy live in client/src/config.)
 *
 * Delivery and payment methods are only the starting values: once the owner changes
 * them in the admin (Settings › Delivery & payment), the saved ones are used instead.
 */
export const storeSettings = {
  orderPrefix: "CS",
  delivery: {
    insideValleyFee: 100,
    outsideValleyFee: 200,
    freeInsideValleyOver: 3000,
    insideValleyTime: "1 to 2 working days",
    outsideValleyTime: "3 to 5 working days",
  },
  paymentMethods: [...PAYMENT_METHOD_VALUES],
} satisfies {
  orderPrefix: string;
  delivery: DeliverySettings;
  paymentMethods: PaymentMethod[];
};

export const MAX_LINE_QUANTITY = 10;

/** GET /api/v1/store: what the shop shows and charges. */
export type PublicStore = {
  store: StoreProfile | null;
  delivery: DeliverySettings;
  paymentMethods: PaymentMethod[];
  announcements: CustomAnnouncement[];
  categories: Department[];
};