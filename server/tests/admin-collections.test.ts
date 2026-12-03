import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { useTestDatabase } from "./setup-db.js";

// Admin sessions are signed with JWT_SECRET; set one before the app loads.
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-test-secret";

const { createApp } = await import("../src/app.js");
const { Admin } = await import("../src/modules/admins/admin.model.js");
const { hashPassword } = await import("../src/core/security/password.js");
const { Product } = await import("../src/modules/products/product.model.js");
const { ProductCollection } = await import("../src/modules/collections/collection.model.js");

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });
const PASSWORD = "correct horse battery staple";

type Source = { kind: "flag"; flag: string } | { kind: "tag"; tag: string } | { kind: "manual"; productSlugs: string[] };
type Item = { slug: string; title: string; description: string; visible: boolean; source: Source; products: number };

const NO_FLAGS = { newArrival: false, bestSeller: false, trending: false, featured: false, onSale: false };
const product = (name: string, overrides: Record<string, unknown> = {}) => ({
  name,
  category: { slug: "men-shirts", name: "Shirts" },
  sellingPrice: 2000,
  images: [],
  colours: [{ name: "Navy", hex: "#1f2a44" }],
  sizes: ["M"],
  variants: [{ size: "M", colour: "Navy", stock: 5 }],
  availability: "ACTIVE",
  flags: NO_FLAGS,
  tags: [],
  description: "",
  specs: [],
  details: [],
  ...overrides,
});

let passwordHash: string;
beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});
beforeEach(async () => {
  await Promise.all([Product.deleteMany({}), Admin.deleteMany({}), ProductCollection.deleteMany({})]);
  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

async function signedIn() {
  const agent = request.agent(app);
  expect((await agent.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD })).status).toBe(200);
  return agent;
}

const find = (list: Item[], slug: string) => list.find((c) => c.slug === slug)!;
const shopCollections = async () => (await request(app).get("/api/v1/collections")).body.collections as Item[];
const DEFAULT_SLUGS = ["new-arrivals", "best-sellers", "trending", "sale", "festive", "winter"];

describe("admin collections", () => {
  it("are for signed-in admins only", async () => {
    expect((await request(app).get("/api/v1/admin/collections")).status).toBe(401);
    expect((await request(app).post("/api/v1/admin/collections").send({ title: "Monsoon", source: { kind: "tag", tag: "monsoon" } })).status).toBe(401);
    expect((await request(app).delete("/api/v1/admin/collections/sale")).status).toBe(401);
  });

  it("start as the defaults, counting the products the shop shows in each", async () => {
    const agent = await signedIn();
    await agent.post("/api/v1/admin/products").send(product("Linen Shirt", { flags: { ...NO_FLAGS, newArrival: true, onSale: true }, tags: ["festive"] }));
    await agent.post("/api/v1/admin/products").send(product("Draft Shirt", { availability: "DRAFT", flags: { ...NO_FLAGS, newArrival: true } }));

    const { collections } = (await agent.get("/api/v1/admin/collections")).body as { collections: Item[] };
    expect(collections.map((c) => c.slug)).toEqual(DEFAULT_SLUGS);
    // The draft isn't in the shop, so it isn't counted.
    expect(find(collections, "new-arrivals")).toMatchObject({ title: "New Arrivals", products: 1, source: { kind: "flag", flag: "newArrival" } });
    expect(find(collections, "sale").products).toBe(1);
    expect(find(collections, "festive")).toMatchObject({ products: 1, source: { kind: "tag", tag: "festive" } });
    expect(find(collections, "winter").products).toBe(0);
    // The shop gets the same list, without counts.
    const shop = await shopCollections();
    expect(shop.map((c) => c.slug)).toEqual(DEFAULT_SLUGS);
    expect(shop[0]).not.toHaveProperty("products");
    expect(await ProductCollection.countDocuments()).toBe(0); // nothing saved until the first change
  });

  it("add a collection by tag, keeping the defaults, and refuse a title used twice", async () => {
    const agent = await signedIn();
    let res = await agent.post("/api/v1/admin/collections").send({ title: "Monsoon Edit", description: "Rain-ready.", source: { kind: "tag", tag: "Monsoon" } });
    expect(res.status).toBe(201);
    expect((res.body.collections as Item[]).at(-1)).toMatchObject({
      slug: "monsoon-edit",
      title: "Monsoon Edit",
      description: "Rain-ready.",
      visible: true,
      source: { kind: "tag", tag: "monsoon" },
    });
    expect(res.body.collections).toHaveLength(7);

    res = await agent.post("/api/v1/admin/collections").send({ title: "monsoon edit", source: { kind: "flag", flag: "trending" } });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ path: ["title"], message: "There's already a collection called monsoon edit." }]);
    expect((await agent.post("/api/v1/admin/collections").send({ title: "Picks", source: { kind: "flag", flag: "cheap" } })).status).toBe(400);
  });

  it("keep hand-picked products in the order picked, dropping ones that no longer exist", async () => {
    const agent = await signedIn();
    const a = (await agent.post("/api/v1/admin/products").send(product("Shirt A"))).body.product;
    const b = (await agent.post("/api/v1/admin/products").send(product("Shirt B"))).body.product;
    const draft = (await agent.post("/api/v1/admin/products").send(product("Shirt C", { availability: "DRAFT" }))).body.product;
    const res = await agent
      .post("/api/v1/admin/collections")
      .send({ title: "Owner's Picks", source: { kind: "manual", productSlugs: [b.slug, "gone-forever", draft.slug, a.slug] } });
    expect(res.status).toBe(201);
    const picks = find(res.body.collections, "owners-picks") as Item & { picked: { slug: string; name: string }[] };
    // The draft stays picked (it shows once published) but isn't counted as in the shop.
    expect(picks).toMatchObject({ products: 2, source: { kind: "manual", productSlugs: [b.slug, draft.slug, a.slug] } });
    expect(picks.picked.map((p) => p.name)).toEqual(["Shirt B", "Shirt C", "Shirt A"]);
    expect(find(res.body.collections, "sale")).not.toHaveProperty("picked");
    const shop = find(await shopCollections(), "owners-picks");
    expect(shop.source).toEqual({ kind: "manual", productSlugs: [b.slug, draft.slug, a.slug] });
    expect(shop).not.toHaveProperty("picked");
  });

  it("edit everything but the slug, switching how products are chosen", async () => {
    const agent = await signedIn();
    const res = await agent.put("/api/v1/admin/collections/festive").send({ title: "Dashain Edit", description: "For the festival.", visible: true, source: { kind: "flag", flag: "featured" } });
    expect(res.status).toBe(200);
    expect(find(res.body.collections, "festive")).toMatchObject({ title: "Dashain Edit", description: "For the festival.", source: { kind: "flag", flag: "featured" } });
    // The old tag doesn't linger once the source is a flag.
    expect(find(res.body.collections, "festive").source).not.toHaveProperty("tag");
    expect((await agent.put("/api/v1/admin/collections/not-there").send({ title: "X", source: { kind: "tag", tag: "x" } })).status).toBe(404);
    // Renaming to its own title in another case is fine; to another collection's isn't.
    expect((await agent.put("/api/v1/admin/collections/sale").send({ title: "SALE", source: { kind: "flag", flag: "onSale" } })).status).toBe(200);
    expect((await agent.put("/api/v1/admin/collections/sale").send({ title: "Winter Layers", source: { kind: "flag", flag: "onSale" } })).status).toBe(400);
  });

  it("hide one from the shop, and delete one", async () => {
    const agent = await signedIn();
    await agent.put("/api/v1/admin/collections/winter").send({ title: "Winter Layers", visible: false, source: { kind: "tag", tag: "winter" } });
    let res = await agent.delete("/api/v1/admin/collections/trending");
    expect(res.status).toBe(200);
    expect((res.body.collections as Item[]).map((c) => c.slug)).toEqual(["new-arrivals", "best-sellers", "sale", "festive", "winter"]);
    expect(find(res.body.collections, "winter").visible).toBe(false);
    expect((await shopCollections()).map((c) => c.slug)).toEqual(["new-arrivals", "best-sellers", "sale", "festive"]);
    res = await agent.delete("/api/v1/admin/collections/trending");
    expect(res.status).toBe(404);
  });

  it("reorder, refusing a list that doesn't match", async () => {
    const agent = await signedIn();
    const order = ["sale", "festive", "new-arrivals", "best-sellers", "trending", "winter"];
    const res = await agent.put("/api/v1/admin/collections/order").send({ order });
    expect(res.status).toBe(200);
    expect((res.body.collections as Item[]).map((c) => c.slug)).toEqual(order);
    expect((await shopCollections()).map((c) => c.slug)).toEqual(order);
    expect((await agent.put("/api/v1/admin/collections/order").send({ order: order.slice(1) })).status).toBe(409);
  });
});
