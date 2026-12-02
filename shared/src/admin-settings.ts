import { z } from "zod";

/** PATCH /api/v1/admin/settings body. Only the fields sent are changed. */
export const updateAdminSettingsSchema = z
  .object({
    /** Show the demo catalogue (products with source DEMO) in the shop. Turn off before handing the store to the client. */
    showDemoProducts: z.boolean(),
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
  updatedAt?: string;
  /** Name of the admin who last changed a setting. */
  updatedBy?: string;
};
