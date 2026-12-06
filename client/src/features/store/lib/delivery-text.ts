import { PAYMENT_METHODS, type DeliverySettings, type PaymentMethod } from "@clothing-store/shared";
import { formatNPR } from "@/lib/money";

/**
 * Wording for the delivery charges and ways to pay the owner set in the admin
 * (Settings › Delivery & payment), so every page says the same thing.
 */

/** "Free inside Kathmandu Valley over Rs. 3,000", or null while the store doesn't offer free delivery. */
export function freeDeliveryText(delivery: DeliverySettings): string | null {
  return delivery.freeInsideValleyOver === null ? null : `Free inside Kathmandu Valley over ${formatNPR(delivery.freeInsideValleyOver)}`;
}

/** Kathmandu Valley's charge: "Rs. 100 (free over Rs. 3,000)", "Rs. 100" or "Free". */
export function valleyChargeText(delivery: DeliverySettings): string {
  if (delivery.insideValleyFee === 0) return "Free";
  const free = delivery.freeInsideValleyOver === null ? "" : ` (free over ${formatNPR(delivery.freeInsideValleyOver)})`;
  return `${formatNPR(delivery.insideValleyFee)}${free}`;
}

/** "Rs. 200", or "Free" when the store doesn't charge. */
export const chargeText = (fee: number) => (fee === 0 ? "Free" : formatNPR(fee));

/** The ways to pay the store offers, with their labels and notes, in display order. */
export const offeredPaymentMethods = (methods: readonly PaymentMethod[]) => PAYMENT_METHODS.filter((method) => methods.includes(method.value));

export const offersCashOnDelivery = (methods: readonly PaymentMethod[]) => methods.includes("cod");

const ONLINE = "by eSewa, Khalti or bank transfer";

/** One line for the product page and cart: cash on delivery if offered, else online payment. */
export function paymentShortText(methods: readonly PaymentMethod[]): string {
  if (offersCashOnDelivery(methods)) return "Cash on delivery available across Nepal";
  return `Pay online ${ONLINE} when we confirm your order`;
}

/** The Policies page's Payment paragraph. */
export function paymentPolicyText(methods: readonly PaymentMethod[]): string {
  const online = `${ONLINE}; our team will share the payment details when confirming your order.`;
  if (!offersCashOnDelivery(methods)) return `Pay online ${online}`;
  return methods.includes("online") ? `Pay cash on delivery anywhere in Nepal. You can also pay online ${online}` : "Pay cash on delivery anywhere in Nepal.";
}
