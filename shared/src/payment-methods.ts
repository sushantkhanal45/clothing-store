/**
 * Ways to pay the shop knows about. Which ones customers see is set in the admin
 * (Settings › Delivery & payment). The shop's pages use this list in the browser: keep zod
 * out of this file (see index.ts).
 */
export const PAYMENT_METHOD_VALUES = ["cod", "online"] as const;
export type PaymentMethod = (typeof PAYMENT_METHOD_VALUES)[number];

export const PAYMENT_METHODS = [
  { value: "cod", label: "Cash on delivery", note: "Pay in cash when your order arrives." },
  {
    value: "online",
    label: "Online payment",
    note: "Pay by eSewa, Khalti or bank transfer. We'll send the details when we confirm your order.",
  },
] as const satisfies readonly { value: PaymentMethod; label: string; note: string }[];

/**
 * Ways to pay the checkout offered before 7 Dec 2026. Orders and saved settings from then may
 * still hold them; both are online payment now.
 */
export const LEGACY_PAYMENT_METHODS = ["esewa", "khalti"] as const;

/** A saved way to pay as it is today: eSewa and Khalti count as online payment. */
export function toPaymentMethod(value: string): PaymentMethod {
  return (LEGACY_PAYMENT_METHODS as readonly string[]).includes(value) ? "online" : (value as PaymentMethod);
}
