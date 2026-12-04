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
    /** Show the demo catalogue (products with source DEMO) in the shop. Turn off before handing the store to the client. */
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

  /** Published demo products (shown in the shop only while `showDemoProducts` is on). */
  demoProductCount: number;

  /** Published products that aren't demo: the store's own. */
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

/** POST /api/v1/admin/auth/password body. Same length rules as the first admin's password. */
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Enter your current password")
      .max(128, "That password is too long"),

    newPassword: z
      .string()
      .min(12, "Use at least 12 characters")
      .max(128, "Keep it under 128 characters"),
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password different from your current one",
  });

export type ChangePasswordInput = z.input<typeof changePasswordSchema>;