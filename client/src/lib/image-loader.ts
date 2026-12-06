import type { ImageLoaderProps } from "next/image";
import { resizedUrl } from "./images";

/**
 * next/image's loader (next.config.ts, `images.loaderFile`): the link for each width of a photo that
 * isn't `unoptimized`. It isn't marked "use client", as Server Components call it too, through
 * getImageProps (campaign-visual.tsx).
 */
export default function imageLoader({ src, width, quality }: ImageLoaderProps) {
  return resizedUrl(src, width, quality);
}
