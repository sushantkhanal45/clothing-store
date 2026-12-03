import { z } from "zod";
import { KATHMANDU_VALLEY_DISTRICTS } from "./nepal.js";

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

const rupees = (max: number) =>
  z
    .number({ error: "Enter an amount in rupees, e.g. 150" })
    .int("Use whole rupees, without paisa")
    .min(0, "The amount can't be below 0")
    .max(max, `Keep this at Rs. ${max.toLocaleString("en-IN")} or less`);

const deliveryTime = z.string().trim().min(2, "Say how long delivery takes, e.g. 1 to 2 working days").max(40, "Keep this under 40 characters");

/** PATCH /api/v1/admin/settings `delivery` field: the whole set of delivery settings. */
export const deliverySettingsSchema = z.object({
  insideValleyFee: rupees(MAX_DELIVERY_FEE),
  outsideValleyFee: rupees(MAX_DELIVERY_FEE),
  freeInsideValleyOver: rupees(1_000_000).min(1, "Enter the order amount for free delivery, e.g. 3000").nullable(),
  insideValleyTime: deliveryTime,
  outsideValleyTime: deliveryTime,
}) satisfies z.ZodType<DeliverySettings>;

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
