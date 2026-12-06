import { z } from "zod";
import { announcementsSchema, type CustomAnnouncement } from "./announcements.js";
import { MAX_DELIVERY_FEE, type DeliverySettings } from "./delivery.js";
import { PAYMENT_METHOD_VALUES, type PaymentMethod } from "./payment-methods.js";
import { storeProfileSchema, type StoreProfile } from "./store-profile.js";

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

/**
 * PATCH /api/v1/admin/settings `paymentMethods` field: the ways customers may pay.
 * At least one; saved once each, in the order of PAYMENT_METHOD_VALUES.
 */
export const paymentMethodsSchema = z
  .array(z.enum(PAYMENT_METHOD_VALUES, { error: "Choose cash on delivery or online payment" }))
  .min(1, "Keep at least one way to pay")
  .transform((methods) => PAYMENT_METHOD_VALUES.filter((method) => methods.includes(method)));

/**
 * PATCH /api/v1/admin/settings body. Only the fields sent are changed, so the admin can
 * save each part as soon as it's edited.
 */
export const updateAdminSettingsSchema = z
  .object({
    /**
     * Show the demo catalogue (products with source DEMO) in the shop instead of the store's own
     * products: on, the shop shows only the demo products; off, only the store's own. Turn off
     * before handing the store to the client.
     */
    showDemoProducts: z.boolean(),

    /** Store name, contact details and social links, saved together. */
    store: storeProfileSchema,

    /** Delivery fees, free delivery and delivery times, saved together. */
    delivery: deliverySettingsSchema,

    /** The ways customers may pay at checkout. */
    paymentMethods: paymentMethodsSchema,

    /** Custom announcement messages, in display order. */
    announcements: announcementsSchema,
  })
  .partial()
  .refine(
    (value) => Object.keys(value).length > 0,
    "Send at least one setting to change",
  );

export type UpdateAdminSettingsInput = z.input<
  typeof updateAdminSettingsSchema
>;

/** GET/PATCH /api/v1/admin/settings response: the settings plus what they affect. */
export type AdminSettings = {
  showDemoProducts: boolean;

  /**
   * Published demo products. The shop shows them, and only them, while `showDemoProducts` is on
   * and this is more than 0.
   */
  demoProductCount: number;

  /** Published products that aren't demo: the store's own. The shop shows them whenever it doesn't show the demos. */
  ownProductCount: number;

  /** Saved store details, or null while the shop still uses the defaults from its config files. */
  store: StoreProfile | null;

  /** Delivery fees and times in use: the saved ones, or the defaults. */
  delivery: DeliverySettings;

  /** Ways customers may pay, in display order. */
  paymentMethods: PaymentMethod[];

  /** Custom announcement messages, in display order. */
  announcements: CustomAnnouncement[];

  updatedAt?: string;

  /** Name of the admin who last changed a setting. */
  updatedBy?: string;
};

/** A new admin password: the same length rules as the first admin's password. */
const newPasswordSchema = z
  .string()
  .min(12, "Use at least 12 characters")
  .max(128, "Keep it under 128 characters");

/** POST /api/v1/admin/auth/password body. */
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Enter your current password")
      .max(128, "That password is too long"),

    newPassword: newPasswordSchema,
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password different from your current one",
  });

export type ChangePasswordInput = z.input<typeof changePasswordSchema>;

/* ---------- Forgotten password ---------- */

/** How long an emailed reset link works. */
export const PASSWORD_RESET_MINUTES = 30;

/** POST /api/v1/admin/auth/forgot-password body. */
export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(254)
    .transform((value) => value.toLowerCase()),
});
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;

/** POST /api/v1/admin/auth/reset-password body: the token from the emailed link, and the new password. */
export const resetPasswordSchema = z.object({
  token: z.string().regex(/^[\w-]{43}$/, "This link isn't complete. Open it from the email again, or ask for a new one."),
  newPassword: newPasswordSchema,
});
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;