import { z } from "zod";

export const LINK_RULE_MESSAGE = "Use a page on this shop, like /shop, or a full link starting with https://";

/**
 * True for a link that's safe to put in an href, as the admin sets them for buttons, tiles and the
 * announcement bar: a page on this shop ("/shop", "/categories/women?sort=new") or a full http(s)
 * web address. Rules out javascript:, data: and other schemes that can run code, and
 * "//other.site" or "/\other.site", which browsers treat as a link to another site.
 */
export function isSafeLink(link: string): boolean {
  // Browsers drop tabs and line breaks inside links, so "/\t/evil.com" would become "//evil.com".
  if (/[\s\u0000-\u001f\u007f]/.test(link)) return false;

  if (link.startsWith("/")) return !/^\/[/\\]/.test(link);

  try {
    const url = new URL(link);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname !== "";
  } catch {
    return false;
  }
}

/** A required link (see `isSafeLink`). */
export const linkSchema = z.string().trim().min(1).max(2048).refine(isSafeLink, LINK_RULE_MESSAGE);

/** A link that may be left empty (""). */
export const optionalLinkSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((link) => link === "" || isSafeLink(link), LINK_RULE_MESSAGE);

/** A photo on this site, as the starting categories and homepage have: "/images/campaigns/x.jpg". */
const SITE_PHOTO = /^\/images(?:\/[\w-]+)+\.(?:jpe?g|png|webp|avif)$/i;

/** True for a link the admin can paste as a photo: a full https:// address. */
export const isPhotoLink = (link: string) => /^https:\/\/[^/\s]+\.[^/\s]+\S*$/i.test(link);

/** True for a photo the admin can set: a full https:// link, or a photo on this site. */
export const isPhotoUrl = (link: string) => isPhotoLink(link) || SITE_PHOTO.test(link);
