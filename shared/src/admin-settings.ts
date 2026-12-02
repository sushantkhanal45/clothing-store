import { z } from "zod";
import { storeProfileSchema, type StoreProfile } from "./store-profile.js";

/** PATCH /api/v1/admin/settings body. Only the fields sent are changed. */
export const updateAdminSettingsSchema = z
  .object({
    /** Show the demo catalogue (products with source DEMO) in the shop. Turn off before handing the store to the client. */
    showDemoProducts: z.boolean(),
    /** Store name, contact details and social links, saved together. */
    store: storeProfileSchema,
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Send at least one setting to change");
export type UpdateAdminSettingsInput = z.input<typeof updateAdminSettingsSchema>;

/** GET/PATCH /api/v1/admin/settings response: the switches plus what they affect. */
export type AdminSettings = {
  showDemoProducts: boolean;
  /** Published demo products (shown in the shop only while `showDemoProducts` is on). */
  demoProductCount: number;
  /** Published products that aren't demo: the store's own. */
  ownProductCount: number;
  /** Saved store details, or null while the shop still uses the defaults from its config files. */
  store: StoreProfile | null;
  updatedAt?: string;
  /** Name of the admin who last changed a setting. */
  updatedBy?: string;
};
