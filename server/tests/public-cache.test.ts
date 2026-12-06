import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./setup-db.js";

// Admin sessions are signed with JWT_SECRET; set one before the app loads.
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-test-secret";

const { createApp } = await import("../src/app.js");
const { Admin } = await import("../src/modules/admins/admin.model.js");
const { hashPassword } = await import("../src/core/security/password.js");
const { Counter, Order } = await import("../src/modules/orders/order.model.js");
const { Product } = await import("../src/modules/products/product.model.js");
const { StoreSetting } = await import("../src/modules/settings/store-setting.model.js");

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });
const PASSWORD = "correct horse battery staple";

/**
 * On Vercel, @vercel/functions reaches the platform through a request context it finds on
 * globalThis. Off Vercel there is none and clearing does nothing; here a stand-in records
 * what the API asks of Vercel's network.
 */
const VERCEL_CONTEXT = Symbol.for("@vercel/request-context");
let clear: () => Promise<void>;
const cleared: unknown[] = [];
const background: Promise<unknown>[] = [];

beforeAll(() => {
  (globalThis as Record<symbol, unknown>)[VERCEL_CONTEXT] = {
    get: () => ({
      purge: {
        dangerouslyDeleteByTag: (tag: string | string[]) => {
          cleared.push(tag);
          return clear();
        },
      },
      waitUntil: (promise: Promise<unknown>) => void background.push(promise),
    }),
  };
});

afterAll(() => {
  delete (globalThis as Record<symbol, unknown>)[VERCEL_CONTEXT];
});

let passwordHash: string;
let shirt: { id: string; variantId: string };

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  cleared.length = 0;
  background.length = 0;
  clear = async () => {};
  await Promise.all([Product.deleteMany({}), Order.deleteMany({}), Counter.deleteMany({}), Admin.deleteMany({}), StoreSetting.deleteMany({})]);
  const product = await Product.create({
    name: "Linen Shirt",
    slug: "linen-shirt",
    sku: "LINEN-SHIRT",
    source: "CLIENT",
    category: { slug: "men-shirts", name: "Shirts" },
    sellingPrice: 1000,
    sizes: ["M"],
    variants: [{ sku: "LINEN-SHIRT-M", size: "M", colour: "Navy", stock: 5 }],
    availability: "ACTIVE",
  });
  shirt = { id: product.id, variantId: product.variants[0]!._id.toString() };
  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

async function signedIn() {
  const agent = request.agent(app);
  expect((await agent.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD })).status).toBe(200);
  return agent;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(condition: () => boolean, what: string) {
  for (const started = Date.now(); Date.now() - started < 5_000; await sleep(20)) {
    if (condition()) return;
  }
  throw new Error(`Timed out waiting for ${what}`);
}

const PUBLIC_ANSWERS = ["/api/v1/products", "/api/v1/products/linen-shirt", "/api/v1/store", "/api/v1/homepage", "/api/v1/collections"];

describe("Vercel's copies of the public answers", () => {
  it("may keep each public answer for a minute, under one tag, without the rate limit's counts", async () => {
    for (const path of PUBLIC_ANSWERS) {
      const response = await request(app).get(path);
      expect(response.status, path).toBe(200);
      expect(response.headers["vercel-cdn-cache-control"], path).toBe("max-age=60, stale-if-error=86400");
      expect(response.headers["vercel-cache-tag"], path).toBe("api-public");
      expect(response.headers["ratelimit"], path).toBeUndefined();
      expect(response.headers["ratelimit-policy"], path).toBeUndefined();
    }
  });

  it("never keeps an error, the health check or an admin answer", async () => {
    const missing = await request(app).get("/api/v1/products/no-such-shirt");
    expect(missing.status).toBe(404);
    expect(missing.headers["vercel-cdn-cache-control"]).toBeUndefined();
    expect(missing.headers["vercel-cache-tag"]).toBeUndefined();

    const health = await request(app).get("/api/v1/health");
    expect(health.status).toBe(200);
    expect(health.headers["vercel-cdn-cache-control"]).toBeUndefined();
    // Only kept answers lose the rate limit's headers.
    expect(health.headers["ratelimit"]).toBeDefined();

    const agent = await signedIn();
    for (const path of ["/api/v1/admin/products", "/api/v1/admin/settings", "/api/v1/admin/auth/me"]) {
      const response = await agent.get(path);
      expect(response.status, path).toBe(200);
      expect(response.headers["vercel-cdn-cache-control"], path).toBeUndefined();
    }
  });

  it("clears them when an admin change succeeds, before its reply goes out", async () => {
    const agent = await signedIn();
    let finishClearing!: () => void;
    clear = () => new Promise<void>((resolve) => (finishClearing = resolve));

    let replied = false;
    const change = agent
      .patch("/api/v1/admin/settings")
      .send({ showDemoProducts: false })
      .then((response) => {
        replied = true;
        return response;
      });
    await waitFor(() => cleared.length === 1, "the copies to be cleared");
    await sleep(200);
    expect(replied).toBe(false);

    finishClearing();
    expect((await change).status).toBe(200);
    expect(cleared).toEqual(["api-public"]);
  });

  it("clears them for any admin change, not just settings: stock, a department, a collection", async () => {
    const agent = await signedIn();
    const changes = [
      await agent.patch(`/api/v1/admin/products/${shirt.id}/stock`).send({ variants: [{ id: shirt.variantId, stock: 4, stockWas: 5 }] }),
      await agent.post("/api/v1/admin/categories").send({ name: "Jackets" }),
      await agent.post("/api/v1/admin/collections").send({ title: "Summer edit", source: { kind: "tag", tag: "summer" } }),
    ];
    for (const response of changes) expect(response.status, JSON.stringify(response.body)).toBeLessThan(300);
    expect(cleared).toEqual(changes.map(() => "api-public"));
  });

  it("clears nothing for a refused or failed change, a sign-in or a read", async () => {
    expect((await request(app).patch("/api/v1/admin/settings").send({ showDemoProducts: false })).status).toBe(401);
    const agent = await signedIn();
    expect((await agent.patch("/api/v1/admin/settings").send({ showDemoProducts: "yes please" })).status).toBe(400);
    expect((await agent.get("/api/v1/admin/settings")).status).toBe(200);
    expect((await agent.post("/api/v1/admin/auth/logout")).status).toBeLessThan(300);
    expect(cleared).toEqual([]);
  });

  it("still makes the change when clearing fails, and says so in the log", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    clear = () => Promise.reject(new Error("429 Too Many Requests"));
    const agent = await signedIn();

    const response = await agent.patch("/api/v1/admin/settings").send({ showDemoProducts: false });
    expect(response.status).toBe(200);
    expect(response.body.settings.showDemoProducts).toBe(false);
    expect(errors).toHaveBeenCalledWith(expect.stringContaining("Couldn't clear"), expect.any(Error));
    errors.mockRestore();
  });

  it("holds a reply for a few seconds at most when Vercel doesn't answer", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    clear = () => new Promise<void>(() => {});
    const agent = await signedIn();

    const started = Date.now();
    const response = await agent.patch("/api/v1/admin/settings").send({ showDemoProducts: false });
    expect(response.status).toBe(200);
    expect(Date.now() - started).toBeGreaterThanOrEqual(2_900);
    expect(errors).toHaveBeenCalledWith(expect.stringContaining("Couldn't clear"), expect.any(Error));
    errors.mockRestore();
  }, 15_000);

  it("clears them in the background after a new order, so the shopper doesn't wait; the same order sent again clears nothing", async () => {
    const key = randomUUID();
    const placeOrder = () =>
      request(app)
        .post("/api/v1/orders")
        .set("Idempotency-Key", key)
        .send({
          customer: {
            fullName: "Sita Sharma",
            phone: "9841234567",
            province: "Bagmati",
            district: "Kathmandu",
            municipality: "Kathmandu Metropolitan City",
            ward: 3,
            tole: "Thamel Marg",
            paymentMethod: "cod",
          },
          items: [{ productId: shirt.id, variantId: shirt.variantId, quantity: 1, unitPrice: 1000 }],
        });

    expect((await placeOrder()).status).toBe(201);
    expect(background).toHaveLength(1);
    await Promise.all(background);
    expect(cleared).toEqual(["api-public"]);

    expect((await placeOrder()).status).toBe(200);
    expect(background).toHaveLength(1);
    expect(cleared).toEqual(["api-public"]);
  });
});
