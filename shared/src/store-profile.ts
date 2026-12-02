import { z } from "zod";
import { NEPAL_MOBILE_PATTERN } from "./nepal.js";

/**
 * The store's public details, edited in the admin (Settings) and shown in the shop:
 * name, tagline, contact details and social links. Until they're saved, the shop uses
 * the defaults in the client's config files.
 */

/** Social profiles the shop can link to, with the sites each one accepts. */
export const SOCIAL_NETWORKS = {
  instagram: { label: "Instagram", hosts: ["instagram.com"], example: "https://instagram.com/yourshop" },
  facebook: { label: "Facebook", hosts: ["facebook.com", "fb.com", "fb.me"], example: "https://facebook.com/yourshop" },
  tiktok: { label: "TikTok", hosts: ["tiktok.com"], example: "https://tiktok.com/@yourshop" },
  youtube: { label: "YouTube", hosts: ["youtube.com", "youtu.be"], example: "https://youtube.com/@yourshop" },
} as const;
export type SocialNetwork = keyof typeof SOCIAL_NETWORKS;
export const SOCIAL_NETWORK_KEYS = Object.keys(SOCIAL_NETWORKS) as SocialNetwork[];

const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`);

/** Adds https:// when it's missing (people often paste "instagram.com/shop"). Returns null if it isn't a web link. */
function toWebUrl(value: string): URL | null {
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    url.protocol = "https:";
    return url;
  } catch {
    return null;
  }
}

/**
 * Empty, or a link to the given site (any page on it). Saved as a full https:// link.
 * The limit is generous because map links copied from the address bar run to hundreds of characters.
 */
function siteLink(message: string, hosts?: readonly string[]) {
  return text(2000).transform((value, ctx) => {
    if (!value) return "";
    const url = toWebUrl(value);
    const host = url?.hostname.toLowerCase();
    if (!url || !host || (hosts && !hosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`)))) {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    }
    return url.toString();
  });
}

/** "+977 981-234 5678" → "9812345678". Returns null if it isn't a Nepali mobile number. */
export function normalizeNepaliMobile(value: string): string | null {
  const compact = value.replace(/[\s()-]/g, "");
  return NEPAL_MOBILE_PATTERN.test(compact) ? compact.slice(-10) : null;
}

/** WhatsApp chat link for a saved number ("9812345678" → "https://wa.me/9779812345678"). */
export const whatsappUrl = (mobile: string) => `https://wa.me/977${mobile}`;

/** PATCH /api/v1/admin/settings `store` field: the whole set of store details. */
export const storeProfileSchema = z.object({
  name: text(60).min(2, "Enter the store name"),
  tagline: text(120),
  contact: z.object({
    phone: text(30).refine((value) => !value || /^\+?[\d\s()-]{6,}$/.test(value), "Enter a phone number, e.g. +977 1-4400000"),
    email: text(120).refine((value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Enter an email like hello@yourshop.com"),
    address: text(200),
    hours: text(100),
    mapUrl: siteLink("Paste the link from Google Maps (Share › Copy link)"),
  }),
  social: z.object({
    /** Nepali mobile number for WhatsApp chats, saved as 10 digits. */
    whatsapp: text(20).transform((value, ctx) => {
      if (!value) return "";
      const mobile = normalizeNepaliMobile(value);
      if (!mobile) {
        ctx.addIssue({ code: "custom", message: "Enter a Nepali mobile number, e.g. 98XXXXXXXX" });
        return z.NEVER;
      }
      return mobile;
    }),
    instagram: siteLink(`Use your Instagram link, e.g. ${SOCIAL_NETWORKS.instagram.example}`, SOCIAL_NETWORKS.instagram.hosts),
    facebook: siteLink(`Use your Facebook link, e.g. ${SOCIAL_NETWORKS.facebook.example}`, SOCIAL_NETWORKS.facebook.hosts),
    tiktok: siteLink(`Use your TikTok link, e.g. ${SOCIAL_NETWORKS.tiktok.example}`, SOCIAL_NETWORKS.tiktok.hosts),
    youtube: siteLink(`Use your YouTube link, e.g. ${SOCIAL_NETWORKS.youtube.example}`, SOCIAL_NETWORKS.youtube.hosts),
  }),
});
/** What the admin form sends (links may be missing https://). */
export type StoreProfileInput = z.input<typeof storeProfileSchema>;
/** What's saved and returned: links are full https:// links, WhatsApp is 10 digits, empty means "not shown". */
export type StoreProfile = z.output<typeof storeProfileSchema>;
