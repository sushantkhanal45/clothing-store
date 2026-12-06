import {
  PAYMENT_METHOD_VALUES,
  storeSettings,
  toPaymentMethod,
  type AdminSettings,
  type CustomAnnouncement,
  type DeliverySettings,
  type PaymentMethod,
  type PublicStore,
  type StoreProfile,
  type updateAdminSettingsSchema,
} from "@clothing-store/shared";
import type { z } from "zod";
import type { AuthenticatedAdmin } from "../../core/middleware/authenticate-admin.js";
import { listCategories } from "../categories/category.service.js";
import { Product, PUBLIC_AVAILABILITY } from "../products/product.model.js";
import {
  STORE_SETTINGS_ID,
  StoreSetting,
  type StoreSettingRecord,
} from "./store-setting.model.js";

type SavedSettings = {
  showDemoProducts: boolean;
  profile: StoreProfile | null;
  delivery: DeliverySettings;
  paymentMethods: PaymentMethod[];
  announcements: CustomAnnouncement[];
  updatedAt?: Date;
  updatedBy?: { name?: string | null } | null;
};

type Loose<T> = { [K in keyof T]?: T[K] | null };

type SavedProfile = {
  name?: string | null;
  tagline?: string | null;
  contact?: Loose<StoreProfile["contact"]> | null;
  social?: Loose<StoreProfile["social"]> | null;
};

/** Saved store details, with every field present (older documents may lack newer fields). */
function toProfile(
  saved: SavedProfile | null | undefined,
): StoreProfile | null {
  if (!saved?.name) return null;

  const contact: Loose<StoreProfile["contact"]> = saved.contact ?? {};
  const social: Loose<StoreProfile["social"]> = saved.social ?? {};

  return {
    name: saved.name,
    tagline: saved.tagline ?? "",
    contact: {
      phone: contact.phone ?? "",
      email: contact.email ?? "",
      address: contact.address ?? "",
      hours: contact.hours ?? "",
      mapUrl: contact.mapUrl ?? "",
    },
    social: {
      whatsapp: social.whatsapp ?? "",
      instagram: social.instagram ?? "",
      facebook: social.facebook ?? "",
      tiktok: social.tiktok ?? "",
      youtube: social.youtube ?? "",
    },
  };
}

/** Saved delivery settings, or the defaults from storeSettings until the owner saves their own. */
function toDelivery(
  saved: Loose<DeliverySettings> | null | undefined,
): DeliverySettings {
  const defaults = storeSettings.delivery;

  if (!saved) return { ...defaults };

  return {
    insideValleyFee: saved.insideValleyFee ?? defaults.insideValleyFee,
    outsideValleyFee: saved.outsideValleyFee ?? defaults.outsideValleyFee,
    freeInsideValleyOver: saved.freeInsideValleyOver ?? null,
    insideValleyTime: saved.insideValleyTime ?? defaults.insideValleyTime,
    outsideValleyTime: saved.outsideValleyTime ?? defaults.outsideValleyTime,
  };
}

/** Saved ways to pay, in display order; all of them until the owner chooses. */
function toPaymentMethods(
  saved: readonly string[] | null | undefined,
): PaymentMethod[] {
  // Settings saved before 7 Dec 2026 may list eSewa or Khalti: both are online payment now.
  const current = (saved ?? []).map(toPaymentMethod);
  const methods = PAYMENT_METHOD_VALUES.filter((method) =>
    current.includes(method),
  );

  return methods.length > 0 ? methods : [...storeSettings.paymentMethods];
}

/** Saved custom announcements, in display order. */
function toAnnouncements(
  saved: StoreSettingRecord["announcements"] | undefined,
): CustomAnnouncement[] {
  return (saved ?? []).map((item) => ({
    id: item.id,
    text: item.text,
    ...(item.href ? { href: item.href } : {}),
    enabled: item.enabled,
  }));
}

/** The saved settings, or the defaults when nothing has been saved yet. */
export async function getStoreSettings(): Promise<SavedSettings> {
  const record =
    await StoreSetting.findById(STORE_SETTINGS_ID).lean<StoreSettingRecord>();

  return {
    showDemoProducts: record?.showDemoProducts ?? true,
    profile: toProfile(record?.profile as SavedProfile | undefined),
    delivery: toDelivery(
      record?.delivery as Loose<DeliverySettings> | undefined,
    ),
    paymentMethods: toPaymentMethods(record?.paymentMethods),
    announcements: toAnnouncements(record?.announcements),
    updatedAt: record?.updatedAt,
    updatedBy: record?.updatedBy,
  };
}

/** GET /api/v1/store: public store details, delivery charges, payment methods and categories. */
export async function getPublicStore(): Promise<PublicStore> {
  const [
    { profile, delivery, paymentMethods, announcements },
    categories,
  ] = await Promise.all([getStoreSettings(), listCategories()]);

  return {
    store: profile,
    delivery,
    paymentMethods,
    announcements,
    categories,
  };
}

/**
 * Whether the shop shows the demo catalogue instead of the store's own products. The shop
 * shows one or the other, never both: the demo products while the demo switch is on, the
 * store's own while it's off. With the switch on but no published demo products, it shows
 * the store's own, so the shop isn't left empty.
 */
export async function shopShowsDemoProducts(): Promise<boolean> {
  // Both at once: every product list and order waits for this, and each is a trip to the database.
  const [{ showDemoProducts }, demo] = await Promise.all([
    getStoreSettings(),
    Product.exists({ source: "DEMO", availability: { $in: PUBLIC_AVAILABILITY } }),
  ]);
  return showDemoProducts && demo !== null;
}

/**
 * Which products customers may see: published ones from the catalogue the shop shows
 * (see shopShowsDemoProducts). Used by the product endpoints and checked again when ordering.
 */
export async function publicProductFilter(): Promise<Record<string, unknown>> {
  const demo = await shopShowsDemoProducts();

  return {
    availability: { $in: PUBLIC_AVAILABILITY },
    source: demo ? "DEMO" : { $ne: "DEMO" },
  };
}

export async function getAdminSettings(): Promise<AdminSettings> {
  const [settings, demoProductCount, ownProductCount] = await Promise.all([
    getStoreSettings(),
    Product.countDocuments({
      availability: { $in: PUBLIC_AVAILABILITY },
      source: "DEMO",
    }),
    Product.countDocuments({
      availability: { $in: PUBLIC_AVAILABILITY },
      source: { $ne: "DEMO" },
    }),
  ]);

  return {
    showDemoProducts: settings.showDemoProducts,
    demoProductCount,
    ownProductCount,
    store: settings.profile,
    delivery: settings.delivery,
    paymentMethods: settings.paymentMethods,
    announcements: settings.announcements,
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
        ...(changes.showDemoProducts === undefined
          ? {}
          : { showDemoProducts: changes.showDemoProducts }),
        ...(changes.store === undefined ? {} : { profile: changes.store }),
        ...(changes.delivery === undefined
          ? {}
          : { delivery: changes.delivery }),
        ...(changes.paymentMethods === undefined
          ? {}
          : { paymentMethods: changes.paymentMethods }),
        ...(changes.announcements === undefined
          ? {}
          : { announcements: changes.announcements }),
        updatedBy: { id: admin.id, name: admin.name },
      },
    },
    { upsert: true },
  );

  return getAdminSettings();
}