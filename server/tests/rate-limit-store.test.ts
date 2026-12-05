import type { Options } from "express-rate-limit";
import { describe, expect, it } from "vitest";
import { MongoRateLimitStore } from "../src/core/security/rate-limit-store.js";
import { useTestDatabase } from "./setup-db.js";

useTestDatabase();

/** A store as express-rate-limit sets it up, with this window. */
function storeWith(prefix: string, windowMs = 60_000) {
  const store = new MongoRateLimitStore(prefix);
  store.init({ windowMs } as Options);
  return store;
}

describe("MongoDB rate-limit store", () => {
  it("counts together across separate instances (as on Vercel)", async () => {
    // Two copies of the API, each with its own limiter object, like two serverless instances.
    const first = storeWith("login");
    const second = storeWith("login");

    expect((await first.increment("203.0.113.9")).totalHits).toBe(1);
    expect((await second.increment("203.0.113.9")).totalHits).toBe(2);
    expect((await first.increment("203.0.113.9")).totalHits).toBe(3);
    expect((await second.get("203.0.113.9"))?.totalHits).toBe(3);
  });

  it("counts hits from many instances at once without losing any", async () => {
    const stores = Array.from({ length: 5 }, () => storeWith("burst"));
    await Promise.all(Array.from({ length: 25 }, (_, i) => stores[i % 5]!.increment("203.0.113.10")));
    expect((await stores[0]!.get("203.0.113.10"))?.totalHits).toBe(25);
  });

  it("keeps each limiter's counts apart", async () => {
    await storeWith("login").increment("203.0.113.11");
    expect(await storeWith("order-lookup").get("203.0.113.11")).toBeUndefined();
  });

  it("starts again once the window has passed", async () => {
    const store = storeWith("short", 50);
    await store.increment("203.0.113.12");
    await store.increment("203.0.113.12");
    await new Promise((resolve) => setTimeout(resolve, 80));

    expect(await store.get("203.0.113.12")).toBeUndefined();
    expect((await store.increment("203.0.113.12")).totalHits).toBe(1);
  });

  it("takes a hit back, and forgets a client on reset", async () => {
    const store = storeWith("login");
    await store.increment("203.0.113.13");
    await store.increment("203.0.113.13");
    await store.decrement("203.0.113.13");
    expect((await store.get("203.0.113.13"))?.totalHits).toBe(1);

    await store.resetKey("203.0.113.13");
    expect(await store.get("203.0.113.13")).toBeUndefined();
  });
});
