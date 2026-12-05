/**
 * True for a photo next/image can resize: one on this site ("/images/…") or on Cloudinary, the only
 * other host next.config.ts allows. Show any other photo as it is (`unoptimized`): the resizer
 * refuses other hosts, so on the live site the photo would show broken, and in development
 * next/image throws. A link with "?…" is shown as it is too, as neither allows a query string.
 */
export const resizable = (url: string) =>
  !url.includes("?") && (/^\/(?![/\\])/.test(url) || url.startsWith("https://res.cloudinary.com/"));
