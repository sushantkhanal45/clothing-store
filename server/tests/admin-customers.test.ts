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

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });
const PASSWORD = "correct horse battery staple";

let passwordHash: string;
beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});
beforeEach(async () => {
  await Promise.all([Order.deleteMany({}), Counter.deleteMany({}), Admin.deleteMany({})]);
  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

async function signedIn() {
  const agent = request.agent(app);
  expect((await agent.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD })).status).toBe(200);
  return agent;
}

let sequence = 0;
/**
 * An order stored as if placed on `day` of December, straight into the database. With a
 * `district`, it's stored the way orders were before 7 Dec 2026: the address in parts, no zone.
 */
function order(day: number, phone: string, fullName: string, total: number, extra: { status?: string; zone?: string; district?: string } = {}) {
  sequence += 1;
  const at = new Date(`2026-12-${String(day).padStart(2, "0")}T06:00:00Z`);
  return {
    orderNumber: `CS-2612${String(day).padStart(2, "0")}-${String(sequence).padStart(4, "0")}`,
    idempotencyKey: randomUUID(),
    status: extra.status ?? "DELIVERED",
    customer: extra.district
      ? { fullName, phone, province: "Bagmati", district: extra.district, municipality: "Kathmandu", ward: 1, tole: "Thamel" }
      : { fullName, phone, zone: extra.zone ?? "INSIDE_VALLEY", address: "Thamel, Kathmandu-26" },
    paymentMethod: "cod",
    items: [],
    subtotal: total,
    deliveryFee: 0,
    total,
    statusHistory: [],
    createdAt: at,
    updatedAt: at,
  };
}

describe("admin customers API", () => {
  it("is for signed-in admins only, and checks the query", async () => {
    expect((await request(app).get("/api/v1/admin/customers")).status).toBe(401);
    const agent = await signedIn();
    expect((await agent.get("/api/v1/admin/customers?sort=name")).status).toBe(400);
    expect((await agent.get("/api/v1/admin/customers")).body).toEqual({ customers: [], page: 1, pageSize: 20, total: 0, summary: { customers: 0, returning: 0 } });
  });

  it("makes one customer per phone number, from their orders", async () => {
    await Order.collection.insertMany([
      order(1, "9841000001", "Sita Sharma", 2000),
      // Same phone, a different spelling and a move: the latest order wins.
      order(5, "9841000001", "Sita Sharma Thapa", 3000, { zone: "OUTSIDE_VALLEY" }),
      order(6, "9841000001", "Sita Sharma Thapa", 9999, { status: "CANCELLED", zone: "OUTSIDE_VALLEY" }),
      // Placed before checkout asked for the zone: it comes from the district.
      order(3, "9841000002", "Ram Thapa", 7000, { district: "Lalitpur" }),
      // Only a cancelled order: still listed, with nothing spent.
      order(2, "9841000003", "Gita Karki", 1500, { status: "CANCELLED" }),
    ]);
    const { body } = await (await signedIn()).get("/api/v1/admin/customers");

    expect(body.summary).toEqual({ customers: 3, returning: 1 });
    expect(body.total).toBe(3);
    // Latest order first.
    expect(body.customers.map((c: { phone: string }) => c.phone)).toEqual(["9841000001", "9841000002", "9841000003"]);
    expect(body.customers[0]).toEqual({
      phone: "9841000001",
      name: "Sita Sharma Thapa",
      zone: "OUTSIDE_VALLEY",
      orders: 2,
      cancelled: 1,
      spent: 5000,
      firstOrderAt: "2026-12-01T06:00:00.000Z",
      lastOrderAt: "2026-12-06T06:00:00.000Z",
      lastOrderNumber: "CS-261206-0003",
    });
    expect(body.customers[1]).toMatchObject({ name: "Ram Thapa", zone: "INSIDE_VALLEY" });
    expect(body.customers[2]).toMatchObject({ name: "Gita Karki", zone: "INSIDE_VALLEY", orders: 0, cancelled: 1, spent: 0 });
  });

  it("sorts by spending or orders, searches any name used or the phone, and pages", async () => {
    await Order.collection.insertMany([
      order(1, "9841000001", "Sita Sharma", 2000),
      order(5, "9841000001", "Sita Thapa", 3000),
      order(3, "9841000002", "Ram Thapa", 7000),
      ...Array.from({ length: 21 }, (_, i) => order(10, `98420000${String(i).padStart(2, "0")}`, `Walk-in ${i}`, 100)),
    ]);
    const agent = await signedIn();

    const spent = (await agent.get("/api/v1/admin/customers?sort=spent")).body;
    expect(spent.customers.slice(0, 2).map((c: { name: string }) => c.name)).toEqual(["Ram Thapa", "Sita Thapa"]);
    const orders = (await agent.get("/api/v1/admin/customers?sort=orders")).body;
    expect(orders.customers[0].name).toBe("Sita Thapa");

    // An earlier spelling still finds them; so do phone digits.
    const byOldName = (await agent.get("/api/v1/admin/customers?q=sharma")).body;
    expect(byOldName.customers.map((c: { phone: string }) => c.phone)).toEqual(["9841000001"]);
    expect(byOldName.summary.customers).toBe(23);
    expect((await agent.get("/api/v1/admin/customers?q=984-1000-002")).body.customers[0].name).toBe("Ram Thapa");

    const first = (await agent.get("/api/v1/admin/customers")).body;
    expect(first.customers).toHaveLength(20);
    expect(first.total).toBe(23);
    expect((await agent.get("/api/v1/admin/customers?page=2")).body.customers).toHaveLength(3);
  });
});
