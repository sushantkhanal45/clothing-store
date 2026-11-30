import type { SocialChannels } from "@/features/store/models/store.model";

/**
 * CLIENT SETTINGS: the store's social links (full URLs).
 * Placeholders until the client gives their own accounts, e.g. "https://wa.me/9779812345678",
 * "https://www.instagram.com/<handle>/", "https://www.facebook.com/<page>/".
 * Safe to import in browser code (no server-only settings here).
 */
export const socialLinks = {
  whatsapp: "https://wa.me/",
  instagram: "https://www.instagram.com/accounts/login/",
  facebook: "https://www.facebook.com/login/",
} satisfies SocialChannels;
