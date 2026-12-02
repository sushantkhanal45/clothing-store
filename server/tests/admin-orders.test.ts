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

let productId: string;
let variantId: string;
let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  await Promise.all([Product.deleteMany({}), Order.deleteMany({}), Counter.deleteMany({}), Admin.deleteMany({})]);
  const product = await Product.create({
    name: "Linen Shirt",
    slug: "linen-shirt",
    sku: "T-1",
    category: { slug: "men-shirts", name: "Shirts" },
    sellingPrice: 1000,
    sizes: ["M"],
    variants: [{ sku: "T-1-M", size: "M", colour: "Navy", stock: 10 }],
    availability: "ACTIVE",
  });
  productId = product.id;
  variantId = product.variants[0]!._id.toString();
  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

async function placeOrder(fullName = customer.fullName, quantity = 1) {
  const res = await request(app)
    .post("/api/v1/orders")
    .set("Idempotency-Key", randomUUID())
    .send({ customer: { ...customer, fullName }, items: [{ productId, variantId, quantity, unitPrice: 1000 }] });
  expect(res.status).toBe(201);
  return res.body.order.orderNumber as string;
}

async function signedIn() {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD });
  expect(res.status).toBe(200);
  return agent;
}

async function stock() {
  const product = await Product.findById(productId).lean();
  return product!.variants[0]!.stock;
}

describe("admin orders API", () => {
  it("refuses requests without a signed-in admin", async () => {
    expect((await request(app).get("/api/v1/admin/orders")).status).toBe(401);
    expect((await request(app).get("/api/v1/admin/orders/CS-261202-0001")).status).toBe(401);
    expect((await request(app).patch("/api/v1/admin/orders/CS-261202-0001/status").send({ status: "CONFIRMED" })).status).toBe(401);
  });

  it("lists orders newest first with counts per status, and searches by name, phone or number", async () => {
    const first = await placeOrder("Sita Sharma");
    const second = await placeOrder("Ram Thapa");
    const agent = await signedIn();

    const all = await agent.get("/api/v1/admin/orders");
    expect(all.status).toBe(200);
    expect(all.body.orders.map((o: { orderNumber: string }) => o.orderNumber)).toEqual([second, first]);
    expect(all.body.counts).toMatchObject({ ALL: 2, PENDING: 2, CONFIRMED: 0 });
    expect(all.body.orders[0]).toMatchObject({ customerName: "Ram Thapa", itemCount: 1, total: 1100, district: "Kathmandu", paymentMethod: "cod" });

    expect((await agent.get("/api/v1/admin/orders?q=ram")).body.orders).toHaveLength(1);
    expect((await agent.get("/api/v1/admin/orders?q=98412")).body.total).toBe(2);
    expect((await agent.get(`/api/v1/admin/orders?q=${first}`)).body.orders[0].orderNumber).toBe(first);
    expect((await agent.get("/api/v1/admin/orders?status=CONFIRMED")).body.total).toBe(0);
    expect((await agent.get("/api/v1/admin/orders?status=NOPE")).status).toBe(400);
  });

  it("moves an order forward and records who did it", async () => {
    const orderNumber = await placeOrder();
    const agent = await signedIn();

    const confirmed = await agent.patch(`/api/v1/admin/orders/${orderNumber}/status`).send({ status: "CONFIRMED", note: "Called the customer" });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.order.status).toBe("CONFIRMED");
    expect(confirmed.body.order.statusHistory.at(-1)).toMatchObject({ status: "CONFIRMED", note: "Called the customer", by: "Store Owner" });

    const detail = await agent.get(`/api/v1/admin/orders/${orderNumber}`);
    expect(detail.status).toBe(200);
    expect(detail.body.order.statusHistory.map((c: { status: string }) => c.status)).toEqual(["PENDING", "CONFIRMED"]);
    // Never backwards.
    expect((await agent.patch(`/api/v1/admin/orders/${orderNumber}/status`).send({ status: "PENDING" })).status).toBe(409);
    expect((await agent.get("/api/v1/admin/orders/CS-000000-9999")).status).toBe(404);
    expect((await agent.get("/api/v1/admin/orders/not-an-order")).status).toBe(400);
  });

  it("can skip ahead (a walk-in order straight to Delivered), and delivered orders are final", async () => {
    const orderNumber = await placeOrder();
    const agent = await signedIn();
    const delivered = await agent.patch(`/api/v1/admin/orders/${orderNumber}/status`).send({ status: "DELIVERED" });
    expect(delivered.status).toBe(200);
    expect(delivered.body.order.status).toBe("DELIVERED");
    expect((await agent.patch(`/api/v1/admin/orders/${orderNumber}/status`).send({ status: "CANCELLED" })).status).toBe(409);
  });

  it("puts the stock back when an order is cancelled, exactly once", async () => {
    const orderNumber = await placeOrder(customer.fullName, 3);
    expect(await stock()).toBe(7);
    const agent = await signedIn();

    const [a, b] = await Promise.all([
      agent.patch(`/api/v1/admin/orders/${orderNumber}/status`).send({ status: "CANCELLED" }),
      agent.patch(`/api/v1/admin/orders/${orderNumber}/status`).send({ status: "CANCELLED" }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(await stock()).toBe(10);

    expect((await agent.patch(`/api/v1/admin/orders/${orderNumber}/status`).send({ status: "CONFIRMED" })).status).toBe(409);
  });
});
