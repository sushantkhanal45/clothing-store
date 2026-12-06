/**
 * Photos are resized by the service that stores them, as Vercel doesn't run Next's resizer for this
 * site (next.config.ts). Unsplash and Cloudinary make a photo any width from its link, so next/image
 * asks them for each photo at the width it's shown, in AVIF or WebP when the browser takes it
 * (image-loader.ts). Any other photo, the shop's own files under /images included, is shown as it
 * is: pass `unoptimized={!resizable(url)}` to next/image. The shop's own files are compressed when
 * they're added (constants/images.ts).
 */

/** The widest photo asked of Unsplash: enough for a full-width photo on a large high-resolution screen. */
const MAX_WIDTH = 2560;

type Resize = (width: number, quality?: number) => string;

/** True for a photo next/image can ask for at any width: one on Unsplash, or uploaded to Cloudinary. */
export const resizable = (url: string) => resizer(url) !== null;

/** The link to the photo at `url`, `width` pixels wide. A link that can't be resized comes back as it is. */
export function resizedUrl(url: string, width: number, quality?: number): string {
  return resizer(url)?.(width, quality) ?? url;
}

function resizer(url: string): Resize | null {
  // Full https links only: "//host/…" and "/\host/…" lead to other sites too, and the shop is on https.
  if (!url.startsWith("https://")) return null;
  let link: URL;
  try {
    link = new URL(url);
  } catch {
    return null;
  }
  if (link.hostname === "images.unsplash.com") return unsplash(link);
  if (link.hostname === "res.cloudinary.com") return cloudinary(link);
  return null;
}

/** A positive number from a link's query, or 0. */
function positive(value: string | null): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

/**
 * Unsplash sizes a photo from `w` and `h`. A link's own width and height only give its shape: the
 * height follows the width asked for, so a cropped photo keeps its crop (the import's links ask for
 * 900 × 1200, cropped to 3:4). The width is what the screen needs, even past the link's own, so a
 * photo shown large on a high-resolution screen stays sharp. A link with a height but no width is
 * shown as it is.
 */
function unsplash(link: URL): Resize | null {
  const ownWidth = positive(link.searchParams.get("w"));
  const ownHeight = positive(link.searchParams.get("h"));
  if (ownHeight && !ownWidth) return null;
  return (width, quality) => {
    const resized = new URL(link);
    const w = Math.min(width, MAX_WIDTH);
    resized.searchParams.set("w", String(w));
    if (ownHeight) resized.searchParams.set("h", String(Math.round((w * ownHeight) / ownWidth)));
    // auto=format picks AVIF or WebP for the browser; fm would fix one format, and dpr would multiply the width.
    resized.searchParams.set("auto", "format");
    resized.searchParams.delete("fm");
    resized.searchParams.delete("dpr");
    resized.searchParams.set("q", String(quality ?? 75));
    return resized.toString();
  };
}

/**
 * Cloudinary takes its steps from the link's path, as in /<cloud>/image/upload/<steps>/v123/<photo>.
 * One more step after the link's own resizes the photo, never wider than it was uploaded (c_limit),
 * in the format and quality that suit the browser. A link without a version gets it first, as its
 * steps can't be told from the photo's folders. A signed link ("s--…--") would break if changed.
 */
function cloudinary(link: URL): Resize | null {
  const upload = /^\/[^/]+\/image\/upload\//.exec(link.pathname)?.[0];
  if (!upload) return null;
  const rest = link.pathname.slice(upload.length);
  if (/(^|\/)s--[^/]+--\//.test(rest)) return null;
  const steps = /^(?:[a-z$][a-z0-9]*_[^/]+\/)*(?=v\d+\/)/.exec(rest)?.[0] ?? "";
  return (width, quality) => {
    const resized = new URL(link);
    resized.pathname = `${upload}${steps}c_limit,w_${width},f_auto,q_${quality ?? "auto"}/${rest.slice(steps.length)}`;
    return resized.toString();
  };
}
