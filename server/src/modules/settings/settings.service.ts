import type { AdminSettings, StoreProfile, updateAdminSettingsSchema } from "@clothing-store/shared";
import type { z } from "zod";
import type { AuthenticatedAdmin } from "../../core/middleware/authenticate-admin.js";
import { Product, PUBLIC_AVAILABILITY } from "../products/product.model.js";
import { STORE_SETTINGS_ID, StoreSetting, type StoreSettingRecord } from "./store-setting.model.js";

type SavedSettings = {
  showDemoProducts: boolean;
  profile: StoreProfile | null;
  updatedAt?: Date;
  updatedBy?: { name?: string | null } | null;
};

type Loose<T> = { [K in keyof T]?: T[K] | null };
type SavedProfile = { name?: string | null; tagline?: string | null; contact?: Loose<StoreProfile["contact"]> | null; social?: Loose<StoreProfile["social"]> | null };

/** Saved store details, with every field present (older documents may lack newer fields). */
function toProfile(saved: SavedProfile | null | undefined): StoreProfile | null {
  if (!saved?.name) return null;
  const contact: Loose<StoreProfile["contact"]> = saved.contact ?? {};
  const social: Loose<StoreProfile["social"]> = saved.social ?? {};
  return {
    name: saved.name,
    tagline: saved.tagline ?? "",
    contact: { phone: contact.phone ?? "", email: contact.email ?? "", address: contact.address ?? "", hours: contact.hours ?? "", mapUrl: contact.mapUrl ?? "" },
    social: {
      whatsapp: social.whatsapp ?? "",
      instagram: social.instagram ?? "",
      facebook: social.facebook ?? "",
      tiktok: social.tiktok ?? "",
      youtube: social.youtube ?? "",
    },
  };
}

/** The saved settings, or the defaults when nothing has been saved yet. */
export async function getStoreSettings(): Promise<SavedSettings> {
  const record = await StoreSetting.findById(STORE_SETTINGS_ID).lean<StoreSettingRecord>();
  return {
    showDemoProducts: record?.showDemoProducts ?? true,
    profile: toProfile(record?.profile as SavedProfile | undefined),
    updatedAt: record?.updatedAt,
    updatedBy: record?.updatedBy,
  };
}

/** GET /api/v1/store: the store's public details, or null while the shop uses its config files. */
export async function getPublicStoreProfile(): Promise<StoreProfile | null> {
  return (await getStoreSettings()).profile;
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
    store: settings.profile,
    updatedAt: settings.updatedAt?.toISOString(),
    updatedBy: settings.updatedBy?.name ?? undefined,
  };
}

/** Saves the settings sent (already checked by updateAdminSettingsSchema), leaving the rest as they are. */
export async function updateAdminSettings(
  changes: z.output<typeof updateAdminSettingsSchema>,
  admin: AuthenticatedAdmin,
): Promise<AdminSettings> {
  await StoreSetting.updateOne(
    { _id: STORE_SETTINGS_ID },
    {
      $set: {
        ...(changes.showDemoProducts === undefined ? {} : { showDemoProducts: changes.showDemoProducts }),
        ...(changes.store === undefined ? {} : { profile: changes.store }),
        updatedBy: { id: admin.id, name: admin.name },
      },
    },
    { upsert: true },
  );
  return getAdminSettings();
}
