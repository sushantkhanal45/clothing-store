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

/** What the product form sends. */
const form = (overrides: Record<string, unknown> = {}) => ({
  name: "Linen Shirt",
  category: { slug: "men-shirts", name: "Shirts" },
  sellingPrice: 2000,
  originalPrice: 2500,
  images: [{ url: "https://res.cloudinary.com/demo/image/upload/shirt.jpg", alt: "Linen shirt" }],
  colours: [{ name: "Navy", hex: "#1f2a44" }],
  sizes: ["M", "L"],
  variants: [
    { size: "M", colour: "Navy", stock: 5 },
    { size: "L", colour: "Navy", stock: 3 },
  ],
  availability: "ACTIVE",
  flags: { newArrival: true, bestSeller: false, trending: false, featured: false, onSale: false },
  tags: ["Summer"],
  description: "An easy shirt.",
  details: ["100% linen", ""],
  ...overrides,
});

let passwordHash: string;
beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});
beforeEach(async () => {
  await Promise.all([Product.deleteMany({}), Order.deleteMany({}), Counter.deleteMany({}), Admin.deleteMany({})]);
  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

async function signedIn() {
  const agent = request.agent(app);
  expect((await agent.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD })).status).toBe(200);
  return agent;
}

describe("admin products API", () => {
  it("is for signed-in admins only", async () => {
    expect((await request(app).get("/api/v1/admin/products")).status).toBe(401);
    expect((await request(app).post("/api/v1/admin/products").send(form())).status).toBe(401);
  });

  it("creates a product with a slug, SKUs and variants, and shows it in the shop when active", async () => {
    const agent = await signedIn();
    const res = await agent.post("/api/v1/admin/products").send(form());
    expect(res.status).toBe(201);
    const product = res.body.product;
    expect(product).toMatchObject({ slug: "linen-shirt", source: "CLIENT", availability: "ACTIVE", tags: ["summer"], details: ["100% linen"] });
    expect(product.sku).toMatch(/^CS-[A-Z0-9]{6}$/);
    expect(product.variants.map((v: { sku: string; stock: number }) => [v.sku, v.stock])).toEqual([
      [`${product.sku}-NAVY-M`, 5],
      [`${product.sku}-NAVY-L`, 3],
    ]);
    expect((await request(app).get("/api/v1/products/linen-shirt")).status).toBe(200);

    // Same name again gets its own address; a draft stays out of the shop.
    const draft = await agent.post("/api/v1/admin/products").send(form({ availability: "DRAFT" }));
    expect(draft.body.product.slug).toBe("linen-shirt-2");
    expect((await request(app).get("/api/v1/products/linen-shirt-2")).status).toBe(404);
  });

  it("explains what's wrong with the form", async () => {
    const agent = await signedIn();
    const res = await agent.post("/api/v1/admin/products").send(form({ originalPrice: 1000, colours: [], name: "" }));
    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((issue: { path: string[] }) => issue.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["name", "colours"]));
    const sku = await agent.post("/api/v1/admin/products").send(form({ sku: "SAME-1" }));
    expect(sku.status).toBe(201);
    const duplicate = await agent.post("/api/v1/admin/products").send(form({ sku: "SAME-1" }));
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.message).toMatch(/SKU is already used/);
  });

  it("lists every product with counts per status and searches by name or SKU", async () => {
    const agent = await signedIn();
    await agent.post("/api/v1/admin/products").send(form());
    await agent.post("/api/v1/admin/products").send(form({ name: "Wool Coat", availability: "DRAFT", sku: "COAT-1" }));
    const all = await agent.get("/api/v1/admin/products");
    expect(all.status).toBe(200);
    expect(all.body.counts).toMatchObject({ ALL: 2, ACTIVE: 1, DRAFT: 1, ARCHIVED: 0 });
    expect(all.body.products[0]).toMatchObject({ name: "Wool Coat", totalStock: 8, soldOut: 0, lowStock: 0 });
    expect((await agent.get("/api/v1/admin/products?q=coat")).body.total).toBe(1);
    expect((await agent.get("/api/v1/admin/products?q=coat-1")).body.total).toBe(1);
    expect((await agent.get("/api/v1/admin/products?status=DRAFT")).body.products[0].name).toBe("Wool Coat");
  });

  it("filters by category, or by every category in a department", async () => {
    const agent = await signedIn();
    await agent.post("/api/v1/admin/products").send(form());
    await agent.post("/api/v1/admin/products").send(form({ name: "Silk Top", category: { slug: "women-tops", name: "Tops" } }));
    await agent.post("/api/v1/admin/products").send(form({ name: "Chinos", category: { slug: "men-trousers", name: "Trousers" }, availability: "DRAFT" }));
    const names = async (category: string) =>
      ((await agent.get(`/api/v1/admin/products?category=${category}`)).body.products as { name: string }[]).map((p) => p.name).sort();
    // "men" isn't the start of "women-tops": only whole department slugs match.
    expect(await names("men")).toEqual(["Chinos", "Linen Shirt"]);
    expect(await names("men-shirts")).toEqual(["Linen Shirt"]);
    expect(await names("women")).toEqual(["Silk Top"]);
    expect(await names("kids")).toEqual([]);
    expect((await agent.get("/api/v1/admin/products?category=men")).body.counts).toMatchObject({ ALL: 2, ACTIVE: 1, DRAFT: 1 });
    expect((await agent.get("/api/v1/admin/products?category=Men!")).status).toBe(400);
  });

  it("filters to the store's own products running low, with a count for the button", async () => {
    const agent = await signedIn();
    const low = (stocks: [number, number]) => [
      { size: "M", colour: "Navy", stock: stocks[0] },
      { size: "L", colour: "Navy", stock: stocks[1] },
    ];
    await agent.post("/api/v1/admin/products").send(form({ name: "Plenty Shirt", variants: low([5, 3]) }));
    await agent.post("/api/v1/admin/products").send(form({ name: "Sold Out Shirt", variants: low([0, 4]) }));
    await agent.post("/api/v1/admin/products").send(form({ name: "Last Two Coat", availability: "DRAFT", variants: low([2, 9]) }));
    const demo = await agent.post("/api/v1/admin/products").send(form({ name: "Demo Tee", variants: low([1, 1]) }));
    // Demo stock is staged, not real: never counted as running low.
    await Product.updateOne({ _id: demo.body.product.id }, { $set: { source: "DEMO" } });

    const all = (await agent.get("/api/v1/admin/products")).body;
    expect(all.total).toBe(4);
    expect(all.runningLow).toBe(2);

    const lowList = (await agent.get("/api/v1/admin/products?stock=low")).body;
    expect(lowList.products.map((p: { name: string }) => p.name).sort()).toEqual(["Last Two Coat", "Sold Out Shirt"]);
    expect(lowList.counts).toMatchObject({ ALL: 2, ACTIVE: 1, DRAFT: 1 });

    const activeLow = (await agent.get("/api/v1/admin/products?stock=low&status=ACTIVE")).body;
    expect(activeLow.products.map((p: { name: string }) => p.name)).toEqual(["Sold Out Shirt"]);
    expect((await agent.get("/api/v1/admin/products?status=ACTIVE")).body.runningLow).toBe(1);
    expect((await agent.get("/api/v1/admin/products?stock=high")).status).toBe(400);
  });

  it("edits a product without losing units sold meanwhile, and keeps variant ids and the address", async () => {
    const agent = await signedIn();
    const created = (await agent.post("/api/v1/admin/products").send(form())).body.product;
    const [m, l] = created.variants;

    // A shopper buys 2 × M while the admin has the form open (showing 5).
    const order = await request(app)
      .post("/api/v1/orders")
      .set("Idempotency-Key", randomUUID())
      .send({ customer, items: [{ productId: created.id, variantId: m.id, quantity: 2, unitPrice: 2000 }] });
    expect(order.status).toBe(201);

    // Admin adds 10 × M (5 → 15 on their screen), leaves L, adds size XL, renames the product.
    const res = await agent.put(`/api/v1/admin/products/${created.id}`).send(
      form({
        name: "Linen Shirt Classic",
        sizes: ["M", "L", "XL"],
        variants: [
          { id: m.id, size: "M", colour: "Navy", stock: 15, stockWas: 5 },
          { id: l.id, size: "L", colour: "Navy", stock: 3, stockWas: 3 },
          { size: "XL", colour: "Navy", stock: 4 },
        ],
      }),
    );
    expect(res.status).toBe(200);
    const updated = res.body.product;
    expect(updated).toMatchObject({ name: "Linen Shirt Classic", slug: "linen-shirt" });
    expect(updated.variants.map((v: { id: string; size: string; stock: number }) => [v.size, v.stock])).toEqual([
      ["M", 13],
      ["L", 3],
      ["XL", 4],
    ]);
    expect(updated.variants[0].id).toBe(m.id);
    expect(updated.variants[1].id).toBe(l.id);
  });

  it("updates stock from the list, never below zero", async () => {
    const agent = await signedIn();
    const created = (await agent.post("/api/v1/admin/products").send(form())).body.product;
    const [m, l] = created.variants;
    const res = await agent.patch(`/api/v1/admin/products/${created.id}/stock`).send({
      variants: [
        { id: m.id, stock: 20, stockWas: 5 },
        { id: l.id, stock: 0, stockWas: 9 }, // screen was out of date: 3 - 9 → clamped to 0
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.product.variants.map((v: { stock: number }) => v.stock)).toEqual([20, 0]);
    const list = await agent.get("/api/v1/admin/products");
    expect(list.body.products[0]).toMatchObject({ totalStock: 20, soldOut: 1 });

    const stale = await agent.patch(`/api/v1/admin/products/${created.id}/stock`).send({ variants: [{ id: "0".repeat(24), stock: 1, stockWas: 0 }] });
    expect(stale.status).toBe(409);
    expect((await agent.get("/api/v1/admin/products/0123456789abcdef01234567")).status).toBe(404);
  });
});
