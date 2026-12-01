import { KATHMANDU_VALLEY_DISTRICTS } from "./nepal.js";

/** Delivery pricing. Kathmandu Valley is one zone, the rest of Nepal another. */
export type DeliverySettings = {
  insideValleyFee: number;
  outsideValleyFee: number;
  /** Orders at or above this subtotal ship free inside the valley. */
  freeInsideValleyOver: number;
  insideValleyTime: string;
  outsideValleyTime: string;
};

export function isInsideValley(district: string | undefined): boolean {
  return Boolean(district && (KATHMANDU_VALLEY_DISTRICTS as readonly string[]).includes(district));
}

/**
 * Delivery fee for an order. Inside Kathmandu Valley it's free above the threshold.
 * Returns null until a district is chosen. Used by the storefront for display and by the
 * server when it creates the order (the server result is the one that counts).
 */
export function deliveryFee(subtotal: number, district: string | undefined, settings: DeliverySettings): number | null {
  if (!district) return null;
  if (isInsideValley(district)) return subtotal >= settings.freeInsideValleyOver ? 0 : settings.insideValleyFee;
  return settings.outsideValleyFee;
}

/** How much more to spend for free valley delivery (0 once reached). */
export function amountToFreeDelivery(subtotal: number, settings: DeliverySettings): number {
  return Math.max(0, settings.freeInsideValleyOver - subtotal);
}
