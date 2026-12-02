import "server-only";
import { normalizeNepaliMobile, type StoreProfileInput } from "@clothing-store/shared";
import { storeConfig } from "@/config/store.config";

/**
 * The store details from the config files (store.config.ts, social.config.ts), which the shop
 * shows until the owner saves their own in Settings. The Settings form starts from these.
 */
export function configStoreProfile(): StoreProfileInput {
  const { name, tagline, contact, social } = storeConfig;
  // The config keeps WhatsApp as a link (https://wa.me/9779812345678); the form wants the number.
  const waNumber = social.whatsapp?.match(/wa\.me\/([^/?#]+)/)?.[1];
  return {
    name,
    tagline,
    contact: { phone: contact.phone, email: contact.email, address: contact.address, hours: contact.hours, mapUrl: contact.mapUrl ?? "" },
    social: {
      whatsapp: (waNumber && normalizeNepaliMobile(waNumber)) || "",
      instagram: social.instagram ?? "",
      facebook: social.facebook ?? "",
      tiktok: social.tiktok ?? "",
      youtube: social.youtube ?? "",
    },
  };
}
