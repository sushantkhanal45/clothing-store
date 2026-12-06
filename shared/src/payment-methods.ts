/**
 * Ways to pay the shop knows about. Which ones customers see is set in the admin
 * (Settings › Delivery & payment). The shop's pages use this list in the browser: keep zod
 * out of this file (see index.ts).
 */
export const PAYMENT_METHOD_VALUES = ["cod", "esewa", "khalti"] as const;
export type PaymentMethod = (typeof PAYMENT_METHOD_VALUES)[number];

export const PAYMENT_METHODS = [
  { value: "cod", label: "Cash on delivery", note: "Pay in cash when your order arrives." },
  { value: "esewa", label: "eSewa", note: "We'll send eSewa details when we confirm your order." },
  { value: "khalti", label: "Khalti", note: "We'll send Khalti details when we confirm your order." },
] as const satisfies readonly { value: PaymentMethod; label: string; note: string }[];
