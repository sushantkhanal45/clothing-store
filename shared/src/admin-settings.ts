import { z } from "zod";
import { announcementsSchema, type CustomAnnouncement } from "./announcements.js";
import { paymentMethodsSchema, type PaymentMethod } from "./checkout.js";
import { deliverySettingsSchema, type DeliverySettings } from "./delivery.js";
import { storeProfileSchema, type StoreProfile } from "./store-profile.js";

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