import { z } from "zod";
import { DELIVERY_ZONES } from "./delivery.js";
import { NEPAL_MOBILE_DIGITS, NEPAL_MOBILE_LENGTH } from "./nepal.js";
import { PAYMENT_METHOD_VALUES } from "./payment-methods.js";

/**
 * Checkout form rules: who the order is for, where it goes and how they'll pay. The server
 * runs the same rules when it creates the order (it never trusts the browser).
 */
export const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(80, "Name is too long"),
  /** 10 digits and nothing else; the form keeps only digits as they're typed (see mobileInput). */
  phone: z
    .string()
    .trim()
    .min(1, "Enter your mobile number")
    .regex(/^\d+$/, "Use digits only, e.g. 98XXXXXXXX")
    .length(NEPAL_MOBILE_LENGTH, `Enter all ${NEPAL_MOBILE_LENGTH} digits of your mobile number`)
    .regex(NEPAL_MOBILE_DIGITS, "Enter a Nepali mobile number, starting with 96, 97 or 98"),
  /** Inside or outside Kathmandu Valley: sets the delivery charge. */
  zone: z.enum(DELIVERY_ZONES, { error: "Choose where we're delivering" }),
  /** The whole address as the shopper writes it: tole, ward, municipality, district, landmark. */
  address: z
    .string()
    .trim()
    .min(1, "Enter your delivery address")
    .min(10, "Add a little more: tole, ward, municipality and district")
    .max(300, "Keep the address under 300 characters"),
  paymentMethod: z.enum(PAYMENT_METHOD_VALUES, { error: "Choose how you'll pay" }),
});

/** What the form fields hold vs. what validation produces (trimmed, typed). */
export type CheckoutFormValues = z.input<typeof checkoutSchema>;
export type CheckoutDetails = z.output<typeof checkoutSchema>;
