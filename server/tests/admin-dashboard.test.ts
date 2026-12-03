import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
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
const { getDashboard } = await import("../src/modules/dashboard/admin-dashboard.service.js");

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });
const PASSWORD = "correct horse battery staple";

let passwordHash: string;
let shirt: { id: string; variantId: string };
let jeans: { id: string; variantId: string };

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

async function product(name: string, stocks: number[], extra: Record<string, unknown> = {}) {
  const created = await Product.create({
    name,
    slug: name.toLowerCase().replace(/\W+/g, "-"),
    sku: `T-${name.length}-${stocks.length}-${Math.random().toString(36).slice(2, 6)}`,
    category: { slug: "men-shirts", name: "Shirts" },
    sellingPrice: 1000,
    sizes: stocks.map((_, i) => `S${i}`),
    variants: stocks.map((stock, i) => ({ sku: `${name}-${i}`, size: `S${i}`, colour: "Navy", stock })),
    availability: "ACTIVE",
    ...extra,
  });
  return { id: created.id as string, variantId: created.variants[0]!._id.toString() };
}

beforeEach(async () => {
  await Promise.all([
    Product.deleteMany({}),
    Order.deleteMany({}),
    Counter.deleteMany({}),
    Admin.deleteMany({}),
  ]);
  shirt = await product("Linen Shirt", [10]);
  jeans = await product("Straight Jeans", [10]);
  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

async function signedIn() {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD });
  expect(res.status).toBe(200);
  return agent;
}

let sequence = 0;
type Line = { item: { id: string; variantId: string }; quantity: number; price: number };

/** An order stored as if placed at `at`, written straight to the database. */
function storedOrder(at: string, phone: string, lines: Line[], status = "PENDING") {
  sequence += 1;
  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.price, 0);
  return {
    orderNumber: `CS-261203-${String(sequence).padStart(4, "0")}`,
    idempotencyKey: randomUUID(),
    status,
    customer: { fullName: `Customer ${phone.slice(-2)}`, phone, province: "Bagmati", district: "Kathmandu", municipality: "Kathmandu", ward: 1, tole: "Thamel" },
    paymentMethod: "cod",
    items: lines.map(({ item, quantity, price }) => ({
      product: new mongoose.Types.ObjectId(item.id),
      variantId: new mongoose.Types.ObjectId(item.variantId),
      sku: "SKU",
      slug: "slug",
      name: item === shirt ? "Linen Shirt (old name)" : "Straight Jeans",
      size: "M",
      colour: "Navy",
      quantity,
      unitPrice: price,
      lineTotal: quantity * price,
    })),
    subtotal,
    deliveryFee: 0,
    total: subtotal,
    statusHistory: [],
    createdAt: new Date(at),
    updatedAt: new Date(at),
  };
}

describe("admin dashboard API", () => {
  it("is only for signed-in admins, and checks the range", async () => {
    expect((await request(app).get("/api/v1/admin/dashboard")).status).toBe(401);
    const agent = await signedIn();
    expect((await agent.get("/api/v1/admin/dashboard?range=1y")).status).toBe(400);

    const empty = await agent.get("/api/v1/admin/dashboard");
    expect(empty.status).toBe(200);
    expect(empty.body).toMatchObject({
      range: "7d",
      totals: { sales: 0, orders: 0, averageOrder: 0, newCustomers: 0 },
      waiting: { PENDING: 0, CONFIRMED: 0, SHIPPED: 0 },
      restock: [],
      restockTotal: 0,
      topProducts: [],
      recentOrders: [],
    });
    expect(empty.body.days).toHaveLength(7);
    expect(empty.body.days.at(-1).date).toBe(empty.body.today);
    expect((await agent.get("/api/v1/admin/dashboard?range=30d")).body.days).toHaveLength(30);
  });

  it("counts an order placed through the shop today", async () => {
    const placed = await request(app)
      .post("/api/v1/orders")
      .set("Idempotency-Key", randomUUID())
      .send({
        customer: { fullName: "Sita Sharma", phone: "9841234567", province: "Bagmati", district: "Kathmandu", municipality: "Kathmandu Metropolitan City", ward: 3, tole: "Thamel Marg", paymentMethod: "cod" },
        items: [{ productId: shirt.id, variantId: shirt.variantId, quantity: 2, unitPrice: 1000 }],
      });
    expect(placed.status).toBe(201);
    const { body } = await (await signedIn()).get("/api/v1/admin/dashboard");

    expect(body.days.at(-1)).toEqual({ date: body.today, sales: placed.body.order.total, orders: 1 });
    expect(body.totals).toEqual({ sales: placed.body.order.total, orders: 1, averageOrder: placed.body.order.total, newCustomers: 1 });
    expect(body.waiting.PENDING).toBe(1);
    expect(body.recentOrders[0]).toMatchObject({ orderNumber: placed.body.order.orderNumber, customerName: "Sita Sharma", itemCount: 2 });
    expect(body.topProducts[0]).toMatchObject({ id: shirt.id, name: "Linen Shirt", unitsSold: 2, sales: 2000 });
  });
});

describe("dashboard numbers", () => {
  // 11:45 am on 3 December in Nepal. The 7 days run from 27 Nov (18:15 UTC on the 26th);
  // the comparison runs from 20 Nov to 26 Nov 11:45 am, Nepal time.
  const now = new Date("2026-12-03T06:00:00Z");

  beforeEach(async () => {
    await Order.collection.insertMany([
      // Customer 01: first order in the comparison period, back again this week.
      storedOrder("2026-11-22T10:00:00Z", "9841000001", [{ item: jeans, quantity: 3, price: 1000 }], "DELIVERED"),
      // 1:45 am on 3 Dec in Nepal, though still 2 Dec in UTC.
      storedOrder("2026-12-02T20:00:00Z", "9841000001", [{ item: shirt, quantity: 1, price: 1500 }]),
      // 11:45 pm on 2 Dec in Nepal.
      storedOrder("2026-12-02T18:00:00Z", "9841000002", [{ item: jeans, quantity: 2, price: 1000 }], "SHIPPED"),
      // Cancelled: not a sale, and not a customer.
      storedOrder("2026-12-01T10:00:00Z", "9841000006", [{ item: jeans, quantity: 5, price: 1000 }], "CANCELLED"),
      // Customer 05 has ordered before, so isn't new this week.
      storedOrder("2026-10-20T10:00:00Z", "9841000005", [{ item: shirt, quantity: 1, price: 400 }], "DELIVERED"),
      storedOrder("2026-11-30T05:00:00Z", "9841000005", [{ item: shirt, quantity: 1, price: 300 }], "DELIVERED"),
      // 12:15 am on 27 Nov in Nepal: the first minutes of the 7 days.
      storedOrder("2026-11-26T18:30:00Z", "9841000004", [{ item: shirt, quantity: 1, price: 700 }]),
      // Later in the day than "now" a week ago, and before the 7 days: in neither period.
      storedOrder("2026-11-26T08:00:00Z", "9841000003", [{ item: shirt, quantity: 1, price: 9999 }]),
    ]);
  });

  it("adds up sales per Nepal day and compares with the same stretch before", async () => {
    const dashboard = await getDashboard("7d", now);

    expect(dashboard.today).toBe("2026-12-03");
    expect(dashboard.days).toEqual([
      { date: "2026-11-27", sales: 700, orders: 1 },
      { date: "2026-11-28", sales: 0, orders: 0 },
      { date: "2026-11-29", sales: 0, orders: 0 },
      { date: "2026-11-30", sales: 300, orders: 1 },
      { date: "2026-12-01", sales: 0, orders: 0 },
      { date: "2026-12-02", sales: 2000, orders: 1 },
      { date: "2026-12-03", sales: 1500, orders: 1 },
    ]);
    // New this week: customers 02 and 04.
    expect(dashboard.totals).toEqual({ sales: 4500, orders: 4, averageOrder: 1125, newCustomers: 2 });
    expect(dashboard.previous).toEqual({ sales: 3000, orders: 1, averageOrder: 3000, newCustomers: 1 });
  });

  it("covers 30 days when asked", async () => {
    const dashboard = await getDashboard("30d", now);
    expect(dashboard.days).toHaveLength(30);
    expect(dashboard.days[0]!.date).toBe("2026-11-04");
    expect(dashboard.totals).toMatchObject({ sales: 3000 + 4500 + 9999, orders: 6, newCustomers: 4 });
    expect(dashboard.previous).toMatchObject({ sales: 400, orders: 1, newCustomers: 1 });
  });

  it("lists best sellers, waiting orders and the newest orders", async () => {
    const dashboard = await getDashboard("7d", now);

    // Units in the 7 days: shirts 3, jeans 2 (the cancelled 5 don't count). The current name is shown.
    expect(dashboard.topProducts).toEqual([
      { id: shirt.id, name: "Linen Shirt", image: undefined, unitsSold: 3, sales: 2500 },
      { id: jeans.id, name: "Straight Jeans", image: undefined, unitsSold: 2, sales: 2000 },
    ]);
    expect(dashboard.waiting).toEqual({ PENDING: 3, CONFIRMED: 0, SHIPPED: 1 });
    expect(dashboard.recentOrders.map((order) => order.total)).toEqual([1500, 2000, 5000, 300, 700]);
    expect(dashboard.recentOrders[2]!.status).toBe("CANCELLED");
  });
});

describe("restock list", () => {
  it("shows the store's own products in the shop that are running out, sold out first", async () => {
    const holey = await product("Wool Coat", [0, 2, 5]);
    const low = await product("Silk Scarf", [1, 1, 8]);
    // Demo stock is staged, not real: never listed.
    await product("Demo Tee", [0, 1], { source: "DEMO" });
    await product("Draft Kurta", [0], { availability: "DRAFT" });
    await product("Archived Cap", [0], { availability: "ARCHIVED" });

    const dashboard = await getDashboard("7d");
    expect(dashboard.restock.map((p) => [p.id, p.soldOut, p.lowStock])).toEqual([
      [holey.id, 1, 1],
      [low.id, 0, 2],
    ]);
    expect(dashboard.restockTotal).toBe(2);
  });
});
