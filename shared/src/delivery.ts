import { KATHMANDU_VALLEY_DISTRICTS } from "./nepal.js";

// The shop's pages use these in the browser: keep zod out of this file (see index.ts). The
// rules for saving delivery settings (deliverySettingsSchema) are in admin-settings.ts.

/** Delivery pricing. Kathmandu Valley is one zone, the rest of Nepal another. Edited in the admin (Settings › Delivery & payment). */
export type DeliverySettings = {
  insideValleyFee: number;
  outsideValleyFee: number;
  /** Orders at or above this subtotal ship free inside the valley. null: no free delivery. */
  freeInsideValleyOver: number | null;
  insideValleyTime: string;
  outsideValleyTime: string;
};

/** Highest delivery fee the admin can set: a typo guard, not a business rule. */
export const MAX_DELIVERY_FEE = 5_000;

export function isInsideValley(district: string | undefined): boolean {
  return Boolean(district && (KATHMANDU_VALLEY_DISTRICTS as readonly string[]).includes(district));
}

/**
 * Delivery fee for an order. Inside Kathmandu Valley it's free above the threshold, if there is one.
 * Returns null until a district is chosen. Used by the storefront for display and by the
 * server when it creates the order (the server result is the one that counts).
 */
export function deliveryFee(subtotal: number, district: string | undefined, settings: DeliverySettings): number | null {
  if (!district) return null;
  if (isInsideValley(district)) {
    const freeOver = settings.freeInsideValleyOver;
    return freeOver !== null && subtotal >= freeOver ? 0 : settings.insideValleyFee;
  }
  return settings.outsideValleyFee;
}

/** How much more to spend for free valley delivery (0 once reached), or null when the store doesn't offer it. */
export function amountToFreeDelivery(subtotal: number, settings: DeliverySettings): number | null {
  if (settings.freeInsideValleyOver === null) return null;
  return Math.max(0, settings.freeInsideValleyOver - subtotal);
}
