import { KATHMANDU_VALLEY_DISTRICTS } from "@/constants/nepal";
import type { DeliverySettings } from "@/features/store/models/store.model";

export function isInsideValley(district: string | undefined): boolean {
  return Boolean(district && (KATHMANDU_VALLEY_DISTRICTS as readonly string[]).includes(district));
}

/**
 * Delivery fee for an order. Inside Kathmandu Valley it's free above the threshold.
 * Returns null until a district is chosen. The backend recalculates this when the
 * order is created; this is for display only.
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
