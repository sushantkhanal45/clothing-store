
import "server-only";
import {
  DEFAULT_CATEGORIES,
  whatsappUrl,
  type PublicStore,
  type StoreProfile,
} from "@clothing-store/shared";
import { cacheLife, cacheTag } from "next/cache";
import { menuConfig, storeAnnouncements, storeConfig } from "@/config/store.config";
import { CACHE_TAGS } from "@/constants/app";
import { apiGet } from "@/lib/api";
import { buildNavigation } from "../lib/navigation";
import type { Announcement, Store } from "../models/store.model";

/** The saved details replace the config file's name, tagline, contact details and social links. Empty means "don't show". */
function withSavedDetails(config: Store, saved: StoreProfile): Store {
  const link = (url: string) => url || undefined;

  return {
    ...config,
    name: saved.name,
    tagline: saved.tagline,
    contact: {
      ...saved.contact,
      mapUrl: link(saved.contact.mapUrl),
    },
    social: {
      whatsapp: saved.social.whatsapp
        ? whatsappUrl(saved.social.whatsapp)
        : undefined,
      instagram: link(saved.social.instagram),
      facebook: link(saved.social.facebook),
      tiktok: link(saved.social.tiktok),
      youtube: link(saved.social.youtube),
    },
  };
}

/** Convert enabled admin announcements into storefront announcements. */
function getCustomAnnouncements(
  announcements: PublicStore["announcements"] | undefined,
): Announcement[] {
  return (announcements ?? [])
    .filter((announcement) => announcement.enabled)
    .map((announcement) => ({
      text: announcement.text,
      ...(announcement.href ? { href: announcement.href } : {}),
    }));
}

/**
 * Returns this storefront's configuration. Each client gets their own deployment,
 * so there is exactly one store per app.
 *
 * Starts from src/config/store.config.ts. GET /api/v1/store adds what the owner set in the
 * admin (Settings): the store details replace the config's name, tagline, contact details and
 * social links once saved, and the delivery fees and ways to pay are always the API's, since
 * those are what an order is charged. The menu is built from the API's categories (admin ›
 * Categories) with the extras in menuConfig. If the API can't be reached, the config is used so the
 * shop still works. Saving in the admin refreshes this straight away (cache tag "store").
 */
export async function getStore(): Promise<Store> {
  "use cache";

  cacheLife("minutes");
  cacheTag(CACHE_TAGS.store);

  const saved = await apiGet<PublicStore>("/api/v1/store").catch(() => null);

  if (!saved) return storeConfig;

  const store = saved.store
    ? withSavedDetails(storeConfig, saved.store)
    : storeConfig;

  const delivery = saved.delivery ?? store.delivery;

  const paymentMethods = saved.paymentMethods?.length
    ? saved.paymentMethods
    : store.paymentMethods;

  const categories = saved.categories?.length
    ? saved.categories
    : DEFAULT_CATEGORIES;

  const automaticAnnouncements = storeAnnouncements(
    delivery,
    paymentMethods,
  );

  const customAnnouncements = getCustomAnnouncements(saved.announcements);

  return {
    ...store,
    delivery,
    paymentMethods,
    categories,
    navigation: buildNavigation(categories, menuConfig),
    announcements: [...customAnnouncements, ...automaticAnnouncements],
  };
}
