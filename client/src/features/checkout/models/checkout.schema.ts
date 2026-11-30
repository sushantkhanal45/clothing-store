import { z } from "zod";
import { MAX_WARD_NUMBER, NEPAL_MOBILE_PATTERN, NEPAL_PROVINCES } from "@/constants/nepal";

export const PAYMENT_METHODS = [
  { value: "cod", label: "Cash on delivery", note: "Pay in cash when your order arrives." },
  { value: "esewa", label: "eSewa", note: "We'll send eSewa details when we confirm your order." },
  { value: "khalti", label: "Khalti", note: "We'll send Khalti details when we confirm your order." },
] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .optional()
    .transform((value) => value || undefined);

/**
 * Checkout form rules. The same rules will run on the server when orders are created
 * (the backend never trusts the browser).
 */
export const checkoutSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name").max(80, "Name is too long"),
    phone: z
      .string()
      .trim()
      .transform((value) => value.replace(/[\s-]/g, ""))
      .pipe(z.string().regex(NEPAL_MOBILE_PATTERN, "Enter a valid Nepali mobile number, e.g. 98XXXXXXXX")),
    province: z.string().min(1, "Choose your province"),
    district: z.string().min(1, "Choose your district"),
    municipality: z.string().trim().min(2, "Enter your municipality or rural municipality").max(80),
    ward: z.coerce
      .number({ error: "Enter your ward number" })
      .int("Ward must be a whole number")
      .min(1, "Ward starts at 1")
      .max(MAX_WARD_NUMBER, `Ward can't be more than ${MAX_WARD_NUMBER}`),
    tole: z.string().trim().min(2, "Enter your tole or street").max(120),
    landmark: optionalText(120),
    instructions: optionalText(300),
    paymentMethod: z.enum(["cod", "esewa", "khalti"]),
  })
  .refine(
    (data) => NEPAL_PROVINCES.find((p) => p.name === data.province)?.districts.some((d) => d === data.district) ?? false,
    { path: ["district"], message: "Choose a district in the selected province" },
  );

/** What the form fields hold (strings) vs. what validation produces (trimmed, typed). */
export type CheckoutFormValues = z.input<typeof checkoutSchema>;
export type CheckoutDetails = z.output<typeof checkoutSchema>;
