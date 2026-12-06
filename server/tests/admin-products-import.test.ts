import { IMPORT_COLUMNS, parseCsv, readProductSheet } from "@clothing-store/shared";
import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { useTestDatabase } from "./setup-db.js";

// Admin sessions are signed with JWT_SECRET; set one before the app loads.
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-test-secret";

const { createApp } = await import("../src/app.js");
const { Admin } = await import("../src/modules/admins/admin.model.js");
const { hashPassword } = await import("../src/core/security/password.js");
const { Product } = await import("../src/modules/products/product.model.js");

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });
const PASSWORD = "correct horse battery staple";

/** A product as the import dialog sends it (read from the sheet). */
const product = (sku: string, overrides: Record<string, unknown> = {}) => ({
  name: `Linen Shirt ${sku}`,
  sku,
  category: { slug: "men-shirts", name: "Shirts" },
  sellingPrice: 2000,
  images: [
    { url: "https://example.com/front.jpg", alt: "Linen shirt" },
    { url: "https://example.com/navy.jpg", alt: "Linen shirt, Navy", colour: "Navy" },
  ],
  colours: [
    { name: "Navy", hex: "#1f2a44" },
    { name: "White", hex: "#ffffff" },
  ],
  sizes: ["M"],
  variants: [
    { size: "M", colour: "Navy", stock: 5 },
    { size: "M", colour: "White", stock: 0, sku: `${sku}-WHITE` },
  ],
  availability: "ACTIVE",
  flags: { newArrival: true, bestSeller: false, trending: false, featured: false, onSale: false },
  tags: [],
  description: "An easy shirt.",
  specs: [{ label: "Material", value: "100% linen" }],
  details: [],
  ...overrides,
});

let passwordHash: string;
beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});
beforeEach(async () => {
  await Promise.all([Product.deleteMany({}), Admin.deleteMany({})]);
  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

async function signedIn() {
  const agent = request.agent(app);
  expect((await agent.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD })).status).toBe(200);
  return agent;
}

describe("bulk product import", () => {
  it("is for signed-in admins only", async () => {
    expect((await request(app).post("/api/v1/admin/products/import").send({ products: [product("A-1")] })).status).toBe(401);
    expect((await request(app).get("/api/v1/admin/products/export")).status).toBe(401);
  });

  it("checks without saving on a dry run, reporting codes and variant SKUs already used", async () => {
    const agent = await signedIn();
    expect((await agent.post("/api/v1/admin/products").send(product("TAKEN-1"))).status).toBe(201);

    const res = await agent.post("/api/v1/admin/products/import").send({
      dryRun: true,
      products: [
        product("NEW-1"),
        product("TAKEN-1"),
        product("NEW-2", { variants: [{ size: "M", colour: "Navy", stock: 1, sku: "TAKEN-1-WHITE" }, { size: "M", colour: "White", stock: 1 }] }),
        product("NEW-3", { sellingPrice: 0 }),
        product("NEW-1"),
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.dryRun).toBe(true);
    expect(res.body.created).toBe(0);
    expect(res.body.results.map((r: { status: string }) => r.status)).toEqual(["ready", "failed", "failed", "failed", "failed"]);
    expect(res.body.results[1].issues).toEqual([
      { path: ["sku"], message: expect.stringMatching(/already in your shop/) },
      { path: ["variants", 1, "sku"], message: expect.stringMatching(/already used by a product in your shop/) },
    ]);
    expect(res.body.results[2].issues).toEqual([{ path: ["variants", 0, "sku"], message: expect.stringMatching(/already used by a product in your shop/) }]);
    expect(res.body.results[3].issues[0].path).toEqual(["sellingPrice"]);
    expect(res.body.results[4].issues[0].message).toMatch(/Another product in this import has the same code/);
    expect(await Product.countDocuments()).toBe(1);
  });

  it("creates the products without problems, with their specs, colour photos and variant SKUs", async () => {
    const agent = await signedIn();
    const res = await agent.post("/api/v1/admin/products/import").send({ products: [product("NEW-1"), product("NEW-2", { name: "" })] });
    expect(res.status).toBe(200);
    expect(res.body.created).toBe(1);
    expect(res.body.results[0]).toMatchObject({ status: "created", id: expect.any(String) });
    expect(res.body.results[1].status).toBe("failed");

    const saved = (await agent.get(`/api/v1/admin/products/${res.body.results[0].id}`)).body.product;
    expect(saved).toMatchObject({
      sku: "NEW-1",
      slug: "linen-shirt-new-1",
      specs: [{ label: "Material", value: "100% linen" }],
      images: [{ url: "https://example.com/front.jpg" }, { url: "https://example.com/navy.jpg", colour: "Navy" }],
    });
    expect(saved.variants.map((v: { sku: string }) => v.sku)).toEqual(["NEW-1-NAVY-M", "NEW-1-WHITE"]);
    // The shop shows it too.
    expect((await request(app).get("/api/v1/products/linen-shirt-new-1")).body.product.specs).toEqual([{ label: "Material", value: "100% linen" }]);
  });

  it("saves many products at once, giving names that repeat -2, -3… in the file's order", async () => {
    const agent = await signedIn();
    expect((await agent.post("/api/v1/admin/products").send({ ...product("OLD-1"), name: "Kurta Set" })).status).toBe(201);

    const products = Array.from({ length: 30 }, (_, i) => product(`KS-${i}`, { name: "Kurta Set" }));
    const res = await agent.post("/api/v1/admin/products/import").send({ products: [...products, product("OLD-1")] });
    expect(res.status).toBe(200);
    expect(res.body.created).toBe(30);
    expect(res.body.results.at(-1)).toMatchObject({ status: "failed", issues: expect.arrayContaining([{ path: ["sku"], message: expect.stringMatching(/already in your shop/) }]) });

    const slugs = await Promise.all(res.body.results.slice(0, 30).map(async (r: { id: string }) => (await Product.findById(r.id).lean())!.slug));
    expect(slugs).toEqual(products.map((_, i) => `kurta-set-${i + 2}`));
  });

  it("accepts imports larger than the usual 1 MB limit", async () => {
    const agent = await signedIn();
    const products = Array.from({ length: 250 }, (_, i) => product(`BIG-${i}`, { description: "x".repeat(4900) }));
    const res = await agent.post("/api/v1/admin/products/import").send({ dryRun: true, products });
    expect(res.status).toBe(200);
    expect(res.body.results).toHaveLength(250);
    // Other routes keep the 1 MB limit, and say so.
    const tooBig = await agent.post("/api/v1/admin/products").send({ ...product("BIG"), description: "x".repeat(1_100_000) });
    expect(tooBig.status).toBe(413);
    expect(tooBig.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("refuses a photo for a colour the product doesn't have", async () => {
    const agent = await signedIn();
    const res = await agent.post("/api/v1/admin/products").send(product("P-1", { images: [{ url: "https://example.com/a.jpg", alt: "A", colour: "Red" }] }));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toEqual(["images", 0, "colour"]);
  });
});

describe("product export", () => {
  it("downloads the listed products as CSV in the import columns, which read back as the same products", async () => {
    const agent = await signedIn();
    await agent.post("/api/v1/admin/products/import").send({ products: [product("EXP-1"), product("EXP-2", { availability: "DRAFT" })] });

    const res = await agent.get("/api/v1/admin/products/export");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/^text\/csv; charset=utf-8/);
    expect(res.headers["content-disposition"]).toMatch(/^attachment; filename="?products-\d{4}-\d{2}-\d{2}\.csv"?$/);
    expect(res.text.startsWith("﻿")).toBe(true);
    const rows = parseCsv(res.text);
    expect(rows[0]).toEqual([...IMPORT_COLUMNS]);
    expect(rows).toHaveLength(5); // two products, two colours each

    const sheet = readProductSheet(res.text, [{ slug: "men-shirts", name: "Shirts" }]);
    expect(sheet.products.map((p) => p.code)).toEqual(["EXP-2", "EXP-1"]);
    expect(sheet.products[1]!.issues).toEqual([]);
    expect(sheet.products[1]!.input).toMatchObject({
      sku: "EXP-1",
      availability: "ACTIVE",
      specs: [{ label: "Material", value: "100% linen" }],
      images: [{ url: "https://example.com/front.jpg" }, { url: "https://example.com/navy.jpg", colour: "Navy" }],
    });

    // Filters match the list's.
    expect(parseCsv((await agent.get("/api/v1/admin/products/export?status=DRAFT")).text)).toHaveLength(3);
  });
});
