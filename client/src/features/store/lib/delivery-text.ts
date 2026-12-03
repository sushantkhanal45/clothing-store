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

/** "eSewa", "eSewa or Khalti", "cash on delivery, eSewa or Khalti". */
function either(labels: string[]): string {
  return labels.length <= 1 ? (labels[0] ?? "") : `${labels.slice(0, -1).join(", ")} or ${labels.at(-1)}`;
}

/** One line for the product page and cart: cash on delivery if offered, else the wallets. */
export function paymentShortText(methods: readonly PaymentMethod[]): string {
  if (offersCashOnDelivery(methods)) return "Cash on delivery available across Nepal";
  return `Pay with ${either(offeredPaymentMethods(methods).map((method) => method.label))} when we confirm your order`;
}

/** The Policies page's Payment paragraph. */
export function paymentPolicyText(methods: readonly PaymentMethod[]): string {
  const wallets = offeredPaymentMethods(methods)
    .filter((method) => method.value !== "cod")
    .map((method) => method.label);
  const walletText = wallets.length ? `${either(wallets)}; our team will share payment details when confirming your order.` : "";
  if (!offersCashOnDelivery(methods)) return `Pay with ${walletText}`;
  return wallets.length ? `Pay cash on delivery anywhere in Nepal. You can also pay with ${walletText}` : "Pay cash on delivery anywhere in Nepal.";
}
