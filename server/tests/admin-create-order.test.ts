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
  fullName: "Gita Rai",
  phone: "9812345678",
  zone: "OUTSIDE_VALLEY",
  address: "Bus Park Road, Ghorahi-5, Dang",
  paymentMethod: "cod",
};

let productId: string;
let variantId: string;
let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  await Promise.all([
    Product.deleteMany({}),
    Order.deleteMany({}),
    Counter.deleteMany({}),
    Admin.deleteMany({}),
    StoreSetting.deleteMany({}),
  ]);

  const product = await Product.create({
    name: "Cotton Kurta",
    slug: "cotton-kurta",
    sku: "K-1",
    category: { slug: "men-kurta", name: "Kurta" },
    sellingPrice: 2000,
    sizes: ["L"],
    variants: [{ sku: "K-1-L", size: "L", colour: "White", stock: 5 }],
    availability: "ACTIVE",
  });
  productId = product.id;
  variantId = product.variants[0]!._id.toString();

  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

async function signedIn() {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD });
  expect(res.status).toBe(200);
  return agent;
}

const order = (changes: Record<string, unknown> = {}) => ({
  source: "WHATSAPP",
  customer,
  items: [{ productId, variantId, quantity: 2, unitPrice: 2000 }],
  deliveryFee: 150,
  discount: 300,
  note: "Wants it before Saturday",
  ...changes,
});

async function stock() {
  const product = await Product.findById(productId).lean();
  return product!.variants[0]!.stock;
}

describe("POST /api/v1/admin/orders", () => {
  it("refuses requests without a signed-in admin", async () => {
    const res = await request(app).post("/api/v1/admin/orders").set("Idempotency-Key", randomUUID()).send(order());
    expect(res.status).toBe(401);
    expect(await Order.countDocuments()).toBe(0);
  });

  it("saves the order with the admin's delivery charge, discount and note, and reserves the stock", async () => {
    const agent = await signedIn();

    const res = await agent.post("/api/v1/admin/orders").set("Idempotency-Key", randomUUID()).send(order());

    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({
      orderNumber: expect.stringMatching(/^CS-\d{6}-0001$/),
      status: "PENDING",
      source: "WHATSAPP",
      customer: { fullName: "Gita Rai", zone: "OUTSIDE_VALLEY", address: "Bus Park Road, Ghorahi-5, Dang", paymentMethod: "cod" },
      items: [{ productId, variantId, name: "Cotton Kurta", colour: "White", size: "L", quantity: 2, unitPrice: 2000 }],
      subtotal: 4000,
      deliveryFee: 150,
      discount: 300,
      total: 3850,
    });
    expect(res.body.order.statusHistory).toEqual([
      { status: "PENDING", at: expect.any(String), note: "Wants it before Saturday", by: "Store Owner" },
    ]);
    expect(await stock()).toBe(3);

    // The detail page shows the same, and the customer can look it up, discount included.
    const { orderNumber } = res.body.order;
    expect((await agent.get(`/api/v1/admin/orders/${orderNumber}`)).body.order).toMatchObject({ source: "WHATSAPP", discount: 300, total: 3850 });

    const lookup = await request(app).post("/api/v1/orders/lookup").send({ orderNumber, phone: customer.phone });
    expect(lookup.status).toBe(200);
    expect(lookup.body.order).toMatchObject({ subtotal: 4000, deliveryFee: 150, discount: 300, total: 3850 });
    expect(JSON.stringify(lookup.body.order)).not.toContain("Saturday");
  });

  it("accepts any of the shop's ways to pay, a free delivery and no discount", async () => {
    const agent = await signedIn();
    // The checkout only offers cash on delivery now.
    expect((await agent.patch("/api/v1/admin/settings").send({ paymentMethods: ["cod"] })).status).toBe(200);

    const res = await agent
      .post("/api/v1/admin/orders")
      .set("Idempotency-Key", randomUUID())
      .send(order({ source: "WALK_IN", customer: { ...customer, paymentMethod: "online" }, deliveryFee: 0, discount: undefined, note: "  " }));

    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ source: "WALK_IN", deliveryFee: 0, total: 4000, customer: { paymentMethod: "online" } });
    expect(res.body.order).not.toHaveProperty("discount");
    expect(res.body.order.statusHistory[0]).not.toHaveProperty("note");
  });

  it("returns the same order for a repeated request, and refuses the key for a different order", async () => {
    const agent = await signedIn();
    const key = randomUUID();

    const first = await agent.post("/api/v1/admin/orders").set("Idempotency-Key", key).send(order());
    const again = await agent.post("/api/v1/admin/orders").set("Idempotency-Key", key).send(order());

    expect(first.status).toBe(201);
    expect(again.status).toBe(200);
    expect(again.body.order.orderNumber).toBe(first.body.order.orderNumber);
    expect(await stock()).toBe(3);

    const changed = await agent.post("/api/v1/admin/orders").set("Idempotency-Key", key).send(order({ discount: 0 }));
    expect(changed.status).toBe(409);
    expect(changed.body.error.code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect(await Order.countDocuments()).toBe(1);
  });

  it("refuses products that are short of stock or re-priced, and changes nothing", async () => {
    const agent = await signedIn();

    const short = await agent
      .post("/api/v1/admin/orders")
      .set("Idempotency-Key", randomUUID())
      .send(order({ items: [{ productId, variantId, quantity: 6, unitPrice: 2000 }] }));
    expect(short.status).toBe(409);
    expect(short.body.error).toMatchObject({
      code: "CART_CHANGED",
      message: "Some products have changed since you added them",
      details: { problems: [{ variantId, reason: "OUT_OF_STOCK", available: 5 }] },
    });

    const repriced = await agent
      .post("/api/v1/admin/orders")
      .set("Idempotency-Key", randomUUID())
      .send(order({ items: [{ productId, variantId, quantity: 1, unitPrice: 1800 }] }));
    expect(repriced.status).toBe(409);
    expect(repriced.body.error.details.problems).toEqual([{ variantId, name: "Cotton Kurta", reason: "PRICE_CHANGED", unitPrice: 2000 }]);

    expect(await Order.countDocuments()).toBe(0);
    expect(await stock()).toBe(5);
  });

  it("refuses a discount above the order's total, and bad input", async () => {
    const agent = await signedIn();
    const send = (body: unknown, key: string | null = randomUUID()) => {
      const req = agent.post("/api/v1/admin/orders");
      return (key ? req.set("Idempotency-Key", key) : req).send(body as object);
    };

    const tooMuch = await send(order({ discount: 4151 }));
    expect(tooMuch.status).toBe(400);
    expect(tooMuch.body.error.details).toEqual([
      { path: ["discount"], message: "The discount can't be more than the order's total, Rs. 4,150" },
    ]);

    expect((await send(order({ source: "WEBSITE" }))).status).toBe(400);
    expect((await send(order({ items: [] }))).status).toBe(400);
    expect((await send(order({ deliveryFee: -1 }))).status).toBe(400);
    expect((await send(order({ customer: { ...customer, phone: "+977 981-2345678" } }))).status).toBe(400);
    expect((await send(order({ customer: { ...customer, zone: undefined } }))).status).toBe(400);
    expect((await send(order(), null)).status).toBe(400);

    expect(await Order.countDocuments()).toBe(0);
    expect(await stock()).toBe(5);
  });

  it("marks orders from the website as such", async () => {
    const placed = await request(app)
      .post("/api/v1/orders")
      .set("Idempotency-Key", randomUUID())
      .send({ customer, items: [{ productId, variantId, quantity: 1, unitPrice: 2000 }] });
    expect(placed.status).toBe(201);
    expect(placed.body.order).not.toHaveProperty("discount");

    const agent = await signedIn();
    const res = await agent.get(`/api/v1/admin/orders/${placed.body.order.orderNumber}`);
    expect(res.body.order).toMatchObject({ source: "WEBSITE", total: 2200 });
    expect(res.body.order.statusHistory[0]).not.toHaveProperty("by");
  });
});
