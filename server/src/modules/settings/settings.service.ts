import type { AdminSettings, UpdateAdminSettingsInput } from "@clothing-store/shared";
import type { AuthenticatedAdmin } from "../../core/middleware/authenticate-admin.js";
import { Product, PUBLIC_AVAILABILITY } from "../products/product.model.js";
import { STORE_SETTINGS_ID, StoreSetting, type StoreSettingRecord } from "./store-setting.model.js";

/** The saved settings, or the defaults when nothing has been saved yet. */
export async function getStoreSettings(): Promise<{ showDemoProducts: boolean; updatedAt?: Date; updatedBy?: { name?: string | null } | null }> {
  const record = await StoreSetting.findById(STORE_SETTINGS_ID).lean<StoreSettingRecord>();
  return { showDemoProducts: record?.showDemoProducts ?? true, updatedAt: record?.updatedAt, updatedBy: record?.updatedBy };
}

/**
 * Which products customers may see: published ones, minus the demo catalogue once the
 * owner has hidden it. Used by the product endpoints and checked again when ordering.
 */
export async function publicProductFilter(): Promise<Record<string, unknown>> {
  const { showDemoProducts } = await getStoreSettings();
  return { availability: { $in: PUBLIC_AVAILABILITY }, ...(showDemoProducts ? {} : { source: { $ne: "DEMO" } }) };
}

export async function getAdminSettings(): Promise<AdminSettings> {
  const [settings, demoProductCount, ownProductCount] = await Promise.all([
    getStoreSettings(),
    Product.countDocuments({ availability: { $in: PUBLIC_AVAILABILITY }, source: "DEMO" }),
    Product.countDocuments({ availability: { $in: PUBLIC_AVAILABILITY }, source: { $ne: "DEMO" } }),
  ]);
  return {
    showDemoProducts: settings.showDemoProducts,
    demoProductCount,
    ownProductCount,
    updatedAt: settings.updatedAt?.toISOString(),
    updatedBy: settings.updatedBy?.name ?? undefined,
  };
}

export async function updateAdminSettings(changes: UpdateAdminSettingsInput, admin: AuthenticatedAdmin): Promise<AdminSettings> {
  await StoreSetting.updateOne(
    { _id: STORE_SETTINGS_ID },
    { $set: { ...changes, updatedBy: { id: admin.id, name: admin.name } } },
    { upsert: true },
  );
  return getAdminSettings();
}
