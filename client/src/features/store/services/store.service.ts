import "server-only";
import { whatsappUrl, type StoreProfile } from "@clothing-store/shared";
import { cacheLife, cacheTag } from "next/cache";
import { storeConfig } from "@/config/store.config";
import { CACHE_TAGS } from "@/constants/app";
import { apiGet } from "@/lib/api";
import type { Store } from "../models/store.model";

/** The saved details replace the config file's name, tagline, contact details and social links. Empty means "don't show". */
function withSavedDetails(config: Store, saved: StoreProfile): Store {
  const link = (url: string) => url || undefined;
  return {
    ...config,
    name: saved.name,
    tagline: saved.tagline,
    contact: { ...saved.contact, mapUrl: link(saved.contact.mapUrl) },
    social: {
      whatsapp: saved.social.whatsapp ? whatsappUrl(saved.social.whatsapp) : undefined,
      instagram: link(saved.social.instagram),
      facebook: link(saved.social.facebook),
      tiktok: link(saved.social.tiktok),
      youtube: link(saved.social.youtube),
    },
  };
}

/**
 * Returns this storefront's configuration. Each client gets their own deployment,
 * so there is exactly one store per app.
 *
 * Starts from src/config/store.config.ts. Once the owner saves the store details in the
 * admin (Settings), GET /api/v1/store returns them and they replace the config's name,
 * tagline, contact details and social links. If the API can't be reached, the config is used
 * so the shop still works. Saving in the admin refreshes this straight away (cache tag "store").
 */
export async function getStore(): Promise<Store> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.store);
  const saved = await apiGet<{ store: StoreProfile | null }>("/api/v1/store")
    .then((response) => response.store)
    .catch(() => null);
  return saved ? withSavedDetails(storeConfig, saved) : storeConfig;
}
