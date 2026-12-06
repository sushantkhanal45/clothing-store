import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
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

const customer = {
  fullName: "Sita Sharma",
  phone: "9841234567",
  province: "Bagmati",
  district: "Kathmandu",
  municipality: "Kathmandu Metropolitan City",
  ward: 3,
  tole: "Thamel Marg",
  paymentMethod: "cod",
};

const product = (slug: string, source: "DEMO" | "CLIENT") => ({
  name: slug,
  slug,
  sku: slug.toUpperCase(),
  source,
  category: { slug: "men-shirts", name: "Shirts" },
  sellingPrice: 1000,
  sizes: ["M"],
  variants: [{ sku: `${slug.toUpperCase()}-M`, size: "M", colour: "Navy", stock: 5 }],
  availability: "ACTIVE" as const,
});

let passwordHash: string;
type Bought = { id: string; variantId: string };
let demo: Bought;
let own: Bought;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  await Promise.all([Product.deleteMany({}), Order.deleteMany({}), Counter.deleteMany({}), Admin.deleteMany({}), StoreSetting.deleteMany({})]);
  const [demoProduct, ownProduct] = await Promise.all([Product.create(product("demo-shirt", "DEMO")), Product.create(product("own-shirt", "CLIENT"))]);
  demo = { id: demoProduct.id, variantId: demoProduct.variants[0]!._id.toString() };
  own = { id: ownProduct.id, variantId: ownProduct.variants[0]!._id.toString() };
  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

async function signedIn() {
  const agent = request.agent(app);
  expect((await agent.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD })).status).toBe(200);
  return agent;
}

const shopSlugs = async () => ((await request(app).get("/api/v1/products")).body.products as { slug: string }[]).map((p) => p.slug).sort();

/** A shopper's order for one of the shirts, as if it were still in their cart. */
const shopOrder = (product: Bought) =>
  request(app)
    .post("/api/v1/orders")
    .set("Idempotency-Key", randomUUID())
    .send({ customer, items: [{ productId: product.id, variantId: product.variantId, quantity: 1, unitPrice: 1000 }] });

describe("admin settings: demo products or the store's own", () => {
  it("is for signed-in admins only", async () => {
    expect((await request(app).get("/api/v1/admin/settings")).status).toBe(401);
    expect((await request(app).patch("/api/v1/admin/settings").send({ showDemoProducts: false })).status).toBe(401);
  });

  it("shows only the demo products while the switch is on, with counts of each kind", async () => {
    const agent = await signedIn();
    const res = await agent.get("/api/v1/admin/settings");
    expect(res.status).toBe(200);
    expect(res.body.settings).toMatchObject({ showDemoProducts: true, demoProductCount: 1, ownProductCount: 1 });

    expect(await shopSlugs()).toEqual(["demo-shirt"]);
    expect((await request(app).get("/api/v1/products/demo-shirt")).status).toBe(200);
    expect((await request(app).get("/api/v1/products/own-shirt")).status).toBe(404);

    // The store's own product can't be ordered while the demos show.
    const order = await shopOrder(own);
    expect(order.status).toBe(409);
    expect(order.body.error.details.problems[0]).toMatchObject({ reason: "UNAVAILABLE" });
  });

  it("shows only the store's own products while it's off, and only the demos again once it's back on", async () => {
    const agent = await signedIn();
    const hidden = await agent.patch("/api/v1/admin/settings").send({ showDemoProducts: false });
    expect(hidden.status).toBe(200);
    expect(hidden.body.settings).toMatchObject({ showDemoProducts: false, demoProductCount: 1, ownProductCount: 1, updatedBy: "Store Owner" });

    expect(await shopSlugs()).toEqual(["own-shirt"]);
    expect((await request(app).get("/api/v1/products/demo-shirt")).status).toBe(404);
    expect((await request(app).get("/api/v1/products/own-shirt")).status).toBe(200);

    // A demo product still in a shopper's cart from before is refused as unavailable; the store's own sells.
    const order = await shopOrder(demo);
    expect(order.status).toBe(409);
    expect(order.body.error.details.problems[0]).toMatchObject({ reason: "UNAVAILABLE" });
    expect((await shopOrder(own)).status).toBe(201);

    expect((await agent.patch("/api/v1/admin/settings").send({ showDemoProducts: true })).status).toBe(200);
    expect(await shopSlugs()).toEqual(["demo-shirt"]);
    expect(await Product.countDocuments({ source: "DEMO" })).toBe(1);
  });

  it("shows the store's own products while the switch is on if there are no demo products to show", async () => {
    await Product.updateOne({ slug: "demo-shirt" }, { $set: { availability: "ARCHIVED" } });
    const agent = await signedIn();
    expect((await agent.get("/api/v1/admin/settings")).body.settings).toMatchObject({ showDemoProducts: true, demoProductCount: 0, ownProductCount: 1 });

    expect(await shopSlugs()).toEqual(["own-shirt"]);
    expect((await shopOrder(own)).status).toBe(201);
  });

  it("offers Create order only the products the shop shows, and takes only those", async () => {
    const agent = await signedIn();
    const offered = async () =>
      ((await agent.get("/api/v1/admin/products?status=ACTIVE&inShop=true")).body.products as { slug: string }[]).map((p) => p.slug);
    const adminOrder = (product: Bought) =>
      agent
        .post("/api/v1/admin/orders")
        .set("Idempotency-Key", randomUUID())
        .send({ source: "WHATSAPP", customer, items: [{ productId: product.id, variantId: product.variantId, quantity: 1, unitPrice: 1000 }], deliveryFee: 0 });

    expect(await offered()).toEqual(["demo-shirt"]);
    const refused = await adminOrder(own);
    expect(refused.status).toBe(409);
    expect(refused.body.error.details.problems[0]).toMatchObject({ reason: "UNAVAILABLE" });

    await agent.patch("/api/v1/admin/settings").send({ showDemoProducts: false });
    expect(await offered()).toEqual(["own-shirt"]);
    expect((await adminOrder(own)).status).toBe(201);
    expect((await adminOrder(demo)).status).toBe(409);

    // Without `inShop` the list still has every product; a value that isn't a yes or no is refused.
    expect((await agent.get("/api/v1/admin/products")).body.total).toBe(2);
    expect((await agent.get("/api/v1/admin/products?inShop=maybe")).status).toBe(400);
  });

  it("rejects an empty or invalid change", async () => {
    const agent = await signedIn();
    expect((await agent.patch("/api/v1/admin/settings").send({})).status).toBe(400);
    expect((await agent.patch("/api/v1/admin/settings").send({ showDemoProducts: "no" })).status).toBe(400);
  });
});

describe("admin settings: store details and social links", () => {
  const details = {
    name: "Himal Threads",
    tagline: "Made in Kathmandu",
    contact: { phone: "+977 1-4400000", email: "hello@himal.com", address: "Thamel, Kathmandu", hours: "10 am to 7 pm", mapUrl: "" },
    social: { whatsapp: "+977 981-234 5678", instagram: "instagram.com/himal", facebook: "", tiktok: "https://www.tiktok.com/@himal", youtube: "" },
  };

  it("has nothing saved at first, so the shop keeps its config defaults", async () => {
    const res = await request(app).get("/api/v1/store");
    expect(res.status).toBe(200);
    expect(res.body.store).toBeNull();
    expect((await (await signedIn()).get("/api/v1/admin/settings")).body.settings.store).toBeNull();
  });

  it("saves the details, tidies pasted links, and shows them to the shop", async () => {
    const agent = await signedIn();
    const res = await agent.patch("/api/v1/admin/settings").send({ store: details });
    expect(res.status).toBe(200);
    const saved = {
      ...details,
      social: { whatsapp: "9812345678", instagram: "https://instagram.com/himal", facebook: "", tiktok: "https://www.tiktok.com/@himal", youtube: "" },
    };
    expect(res.body.settings).toMatchObject({ store: saved, showDemoProducts: true, updatedBy: "Store Owner" });
    expect((await request(app).get("/api/v1/store")).body.store).toEqual(saved);

    // Hiding the demo products leaves the details alone, and the other way round.
    await agent.patch("/api/v1/admin/settings").send({ showDemoProducts: false });
    expect((await request(app).get("/api/v1/store")).body.store.name).toBe("Himal Threads");
    await agent.patch("/api/v1/admin/settings").send({ store: { ...details, name: "Himal Threads Co." } });
    expect((await agent.get("/api/v1/admin/settings")).body.settings).toMatchObject({ showDemoProducts: false, store: { name: "Himal Threads Co." } });
  });

  it("explains each wrong field and saves nothing", async () => {
    const agent = await signedIn();
    const res = await agent.patch("/api/v1/admin/settings").send({
      store: { ...details, name: "", social: { ...details.social, instagram: "facebook.com/himal", whatsapp: "123" } },
    });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((issue: { path: string[] }) => issue.path.join("."));
    expect(fields).toEqual(expect.arrayContaining(["store.name", "store.social.instagram", "store.social.whatsapp"]));
    expect((await request(app).get("/api/v1/store")).body.store).toBeNull();
    expect((await request(app).patch("/api/v1/admin/settings").send({ store: details })).status).toBe(401);
  });
});

describe("admin settings: announcement links", () => {
  const announcement = (href?: string) => ({ id: "sale", text: "Winter sale now on", href, enabled: true });

  it("saves a link to a page on the shop or to another site", async () => {
    const agent = await signedIn();
    for (const href of ["/collections/sale", "https://example.com/sale"]) {
      const res = await agent.patch("/api/v1/admin/settings").send({ announcements: [announcement(href)] });
      expect(res.status).toBe(200);
      expect(res.body.settings.announcements[0].href).toBe(href);
    }
  });

  it("refuses a link that would run code, and saves nothing", async () => {
    const agent = await signedIn();
    const res = await agent.patch("/api/v1/admin/settings").send({ announcements: [announcement("javascript:alert(1)")] });

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].message).toBe("Use a page on this shop, like /shop, or a full link starting with https://");
    expect((await request(app).get("/api/v1/store")).body.announcements ?? []).toEqual([]);
  });
});
