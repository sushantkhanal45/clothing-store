import { dangerouslyDeleteByTag } from "@vercel/functions";
import type { RequestHandler, Response } from "express";

/**
 * Vercel's network keeps a copy of the shop's public answers (products, store details, homepage,
 * collections). The shop's server then gets them in milliseconds instead of waking the API and
 * the database, and those requests don't count towards the API's 300-a-minute limit. Off Vercel
 * (your computer, tests) nothing keeps them, and clearing does nothing.
 *
 * A copy is fresh for a minute, the time the shop keeps its own. Anything that changes what
 * shoppers see clears every copy at once: an admin change before its reply goes out, and a new
 * order (stock) in the background.
 */

/** The tag every public answer carries, so one call clears them all. Not one of the shop's own tags ("products", "store"...). */
export const PUBLIC_CACHE_TAG = "api-public";

/** Read by Vercel's network only: browsers and the shop's server never see it. */
const CDN_CACHE_CONTROL = "Vercel-CDN-Cache-Control";
const CACHE_TAG = "Vercel-Cache-Tag";

/** How long a copy is served without asking the API. */
const FRESH_SECONDS = 60;
/** If the API fails (the database connection dropped, say), the last good copy is served for up to a day instead. */
const IF_ERROR_SECONDS = 24 * 60 * 60;
/** An admin's reply waits this long at most for the copies to be cleared. */
const CLEAR_TIMEOUT_MS = 3_000;

/** For the public GET routes. Error answers drop it again (stopPublicCaching, in the error handler). */
export const cachePublicly: RequestHandler = (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") {
    res.set(CDN_CACHE_CONTROL, `max-age=${FRESH_SECONDS}, stale-if-error=${IF_ERROR_SECONDS}`);
    res.set(CACHE_TAG, PUBLIC_CACHE_TAG);
    // The rate limit's counts are those of whoever asked first, not of everyone the copy goes to.
    res.removeHeader("RateLimit");
    res.removeHeader("RateLimit-Policy");
  }
  next();
};

/** Keeps an answer out of Vercel's network: no error is ever served from a copy. */
export function stopPublicCaching(res: Response): void {
  if (res.headersSent) return;
  res.removeHeader(CDN_CACHE_CONTROL);
  res.removeHeader(CACHE_TAG);
}

/**
 * Deletes every copy of the public answers, so the next request for each reaches the API.
 * Deletes, rather than marks as out of date: a copy marked out of date is still served once
 * more, and the shop would take that old answer as the new one.
 *
 * Never throws, and gives up after a few seconds: if clearing fails, the copies run out within
 * the minute anyway.
 */
export async function clearPublicCache(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`Vercel didn't answer within ${CLEAR_TIMEOUT_MS} ms`)), CLEAR_TIMEOUT_MS);
  });
  try {
    await Promise.race([dangerouslyDeleteByTag(PUBLIC_CACHE_TAG), timeout]);
  } catch (error) {
    console.error("[public-cache] Couldn't clear the saved public answers; they run out within a minute:", error);
  } finally {
    clearTimeout(timer);
  }
}

const CHANGES = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * For the admin routes: when a change succeeds, the copies are cleared before its reply goes out.
 * Straight after the reply, the admin refreshes the shop (refreshShop in the admin), and the
 * shop's next request must find the new data, so clearing can't wait until after the reply.
 * Admin routes reply with res.json; a refused or failed change clears nothing. (A request for
 * a public answer that was already on its way can still leave an old copy behind; it runs out
 * within the minute.)
 */
export const clearPublicCacheOnChange: RequestHandler = (req, res, next) => {
  if (!CHANGES.has(req.method)) return next();
  const reply = res.json.bind(res);
  res.json = (body?: unknown) => {
    if (res.statusCode >= 400) return reply(body);
    void clearPublicCache()
      .then(() => reply(body))
      .catch((error: unknown) => console.error("[public-cache] Couldn't send the reply after clearing:", error));
    return res;
  };
  next();
};
