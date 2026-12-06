/** Where the API runs on a developer's computer (`npm run dev:server`). */
const LOCAL_API = "http://localhost:4000";

/**
 * The Express API's address, from API_URL, checked. next.config.ts reads it first, so a missing
 * or mistyped API_URL stops `next build` (and `next dev`) with a message saying what to fix.
 * Without the check the build would go on and every page would fail with "Couldn't reach the
 * API". On Vercel a failed build leaves the last good deployment live.
 *
 * A trailing slash is fine (it's dropped). The shop adds /api/v1 itself, so API_URL is the address only.
 */
export function apiUrlFrom(env: Partial<Record<string, string>>): string {
  const value = env.API_URL?.trim();

  if (!value) {
    // On Vercel there's no API on localhost.
    if (env.VERCEL) {
      throw new Error(
        "API_URL isn't set. In Vercel, add API_URL to the project's environment variables (the site's own address, such as https://myshop.vercel.app), then redeploy.",
      );
    }
    return LOCAL_API;
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`API_URL "${value}" isn't a web address. Use the full address, such as https://myshop.vercel.app or ${LOCAL_API}.`);
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`API_URL "${value}" must start with https:// (or http:// on your computer), such as https://myshop.vercel.app.`);
  }
  if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
    throw new Error(`API_URL "${value}" should be the address only: ${url.origin}. The shop adds /api/v1 itself.`);
  }

  return url.origin;
}
