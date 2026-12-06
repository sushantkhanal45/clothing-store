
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

const app = createApp({
  NODE_ENV: "test",
  CORS_ORIGINS: ["http://localhost:3000"],
});

const PASSWORD = "correct horse battery staple";

const customer = {
  fullName: "Sita Sharma",
  phone: "9841234567",
  zone: "INSIDE_VALLEY",
  address: "Thamel Marg, Kathmandu-26",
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
  ]);

  const product = await Product.create({
    name: "Linen Shirt",
    slug: "linen-shirt",
    sku: "T-1",
    category: {
      slug: "men-shirts",
      name: "Shirts",
    },
    sellingPrice: 1000,
    sizes: ["M"],
    variants: [
      {
        sku: "T-1-M",
        size: "M",
        colour: "Navy",
        stock: 10,
      },
    ],
    availability: "ACTIVE",
  });

  productId = product.id;
  variantId = product.variants[0]!._id.toString();

  await Admin.create({
    name: "Store Owner",
    email: "owner@example.com",
    passwordHash,
    status: "ACTIVE",
  });
});

async function placeOrder(
  fullName = customer.fullName,
  quantity = 1,
) {
  const res = await request(app)
    .post("/api/v1/orders")
    .set("Idempotency-Key", randomUUID())
    .send({
      customer: {
        ...customer,
        fullName,
      },
      items: [
        {
          productId,
          variantId,
          quantity,
          unitPrice: 1000,
        },
      ],
    });

  expect(res.status).toBe(201);

  return res.body.order.orderNumber as string;
}

async function signedIn() {
  const agent = request.agent(app);

  const res = await agent
    .post("/api/v1/admin/auth/login")
    .send({
      email: "owner@example.com",
      password: PASSWORD,
    });

  expect(res.status).toBe(200);

  return agent;
}

async function stock() {
  const product = await Product.findById(productId).lean();

  return product!.variants[0]!.stock;
}

describe("admin orders API", () => {
  it("refuses requests without a signed-in admin", async () => {
    expect(
      (await request(app).get("/api/v1/admin/orders")).status,
    ).toBe(401);

    expect(
      (
        await request(app).get(
          "/api/v1/admin/orders/CS-261202-0001",
        )
      ).status,
    ).toBe(401);

    expect(
      (
        await request(app)
          .patch(
            "/api/v1/admin/orders/CS-261202-0001/status",
          )
          .send({ status: "CONFIRMED" })
      ).status,
    ).toBe(401);
  });

  it("lists orders newest first with counts per status, and searches by name, phone or number", async () => {
    const first = await placeOrder("Sita Sharma");
    const second = await placeOrder("Ram Thapa");

    const agent = await signedIn();

    const all = await agent.get("/api/v1/admin/orders");

    expect(all.status).toBe(200);

    expect(
      all.body.orders.map((o: { orderNumber: string }) => o.orderNumber),
    ).toEqual([second, first]);

    expect(all.body.counts).toMatchObject({
      ALL: 2,
      PENDING: 2,
      CONFIRMED: 0,
    });

    expect(all.body.orders[0]).toMatchObject({
      customerName: "Ram Thapa",
      itemCount: 1,
      total: 1100,
      zone: "INSIDE_VALLEY",
      paymentMethod: "cod",
    });

    expect(
      (await agent.get("/api/v1/admin/orders?q=ram")).body.orders,
    ).toHaveLength(1);

    expect(
      (await agent.get("/api/v1/admin/orders?q=98412")).body.total,
    ).toBe(2);

    expect(
      (await agent.get(`/api/v1/admin/orders?q=${first}`)).body.orders[0]
        .orderNumber,
    ).toBe(first);

    expect(
      (await agent.get("/api/v1/admin/orders?status=CONFIRMED")).body.total,
    ).toBe(0);

    expect(
      (await agent.get("/api/v1/admin/orders?status=NOPE")).status,
    ).toBe(400);
  });

  it("moves an order forward and records who did it", async () => {
    const orderNumber = await placeOrder();
    const agent = await signedIn();

    const confirmed = await agent
      .patch(`/api/v1/admin/orders/${orderNumber}/status`)
      .send({
        status: "CONFIRMED",
        note: "Called the customer",
      });

    expect(confirmed.status).toBe(200);
    expect(confirmed.body.order.status).toBe("CONFIRMED");
    // Only a cancel puts stock back, so only a cancel can have lines it couldn't.
    expect(confirmed.body.stockNotReturned).toEqual([]);

    expect(
      confirmed.body.order.statusHistory.at(-1),
    ).toMatchObject({
      status: "CONFIRMED",
      note: "Called the customer",
      by: "Store Owner",
    });

    const detail = await agent.get(
      `/api/v1/admin/orders/${orderNumber}`,
    );

    expect(detail.status).toBe(200);

    expect(
      detail.body.order.statusHistory.map(
        (c: { status: string }) => c.status,
      ),
    ).toEqual(["PENDING", "CONFIRMED"]);

    // Never backwards.
    expect(
      (
        await agent
          .patch(`/api/v1/admin/orders/${orderNumber}/status`)
          .send({ status: "PENDING" })
      ).status,
    ).toBe(409);

    expect(
      (await agent.get("/api/v1/admin/orders/CS-000000-9999")).status,
    ).toBe(404);

    expect(
      (await agent.get("/api/v1/admin/orders/not-an-order")).status,
    ).toBe(400);
  });

  it("can skip ahead (a walk-in order straight to Delivered), and delivered orders are final", async () => {
    const orderNumber = await placeOrder();
    const agent = await signedIn();

    const delivered = await agent
      .patch(`/api/v1/admin/orders/${orderNumber}/status`)
      .send({
        status: "DELIVERED",
      });

    expect(delivered.status).toBe(200);
    expect(delivered.body.order.status).toBe("DELIVERED");

    expect(
      (
        await agent
          .patch(`/api/v1/admin/orders/${orderNumber}/status`)
          .send({ status: "CANCELLED" })
      ).status,
    ).toBe(409);
  });

  it("puts the stock back when an order is cancelled, exactly once", async () => {
    const orderNumber = await placeOrder(customer.fullName, 3);

    expect(await stock()).toBe(7);

    // Use two independent admin sessions.
    const [adminA, adminB] = await Promise.all([
      signedIn(),
      signedIn(),
    ]);

    const [a, b] = await Promise.all([
      adminA
        .patch(`/api/v1/admin/orders/${orderNumber}/status`)
        .send({ status: "CANCELLED" }),

      adminB
        .patch(`/api/v1/admin/orders/${orderNumber}/status`)
        .send({ status: "CANCELLED" }),
    ]);

    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect([a, b].find((res) => res.status === 200)!.body.stockNotReturned).toEqual([]);

    // Stock must be restored only once.
    expect(await stock()).toBe(10);

    const order = await Order.findOne({ orderNumber }).lean();

    expect(order?.status).toBe("CANCELLED");

    expect(
      order?.statusHistory.filter(
        (change) => change.status === "CANCELLED",
      ),
    ).toHaveLength(1);

    // A later attempt cannot cancel or restore stock again.
    expect(
      (
        await adminA
          .patch(`/api/v1/admin/orders/${orderNumber}/status`)
          .send({ status: "CONFIRMED" })
      ).status,
    ).toBe(409);

    expect(await stock()).toBe(10);
  });

  it("cancels an order whose size was removed, noting the stock that couldn't go back", async () => {
    const orderNumber = await placeOrder(customer.fullName, 2);
    expect(await stock()).toBe(8);

    // The owner removes the size that was bought, after the order was placed.
    await Product.updateOne({ _id: productId }, { $pull: { variants: { _id: variantId } } });

    const res = await (await signedIn())
      .patch(`/api/v1/admin/orders/${orderNumber}/status`)
      .send({ status: "CANCELLED", note: "Customer changed their mind" });

    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe("CANCELLED");
    expect(res.body.stockNotReturned).toEqual([{ name: "Linen Shirt", size: "M", colour: "Navy", quantity: 2 }]);
    // The admin's note stays, and the lines that couldn't go back follow on their own line.
    expect(res.body.order.statusHistory.at(-1)).toMatchObject({
      status: "CANCELLED",
      by: "Store Owner",
      note: "Customer changed their mind\nNot put back in stock, as the product or that size and colour was removed: Linen Shirt (M, Navy) × 2.",
    });
    expect((await Order.findOne({ orderNumber }).lean())?.status).toBe("CANCELLED");
  });

  it("cancels an order whose product was deleted, putting the rest back in stock", async () => {
    const top = await Product.create({
      name: "Silk Top",
      slug: "silk-top",
      sku: "T-2",
      category: { slug: "women-tops", name: "Tops" },
      sellingPrice: 500,
      sizes: ["S"],
      variants: [{ sku: "T-2-S", size: "S", colour: "Red", stock: 5 }],
      availability: "ACTIVE",
    });
    const topVariantId = top.variants[0]!._id.toString();

    const placed = await request(app)
      .post("/api/v1/orders")
      .set("Idempotency-Key", randomUUID())
      .send({
        customer,
        items: [
          { productId, variantId, quantity: 1, unitPrice: 1000 },
          { productId: top.id, variantId: topVariantId, quantity: 2, unitPrice: 500 },
        ],
      });
    expect(placed.status).toBe(201);
    const topStock = async () => (await Product.findById(top.id).lean())!.variants[0]!.stock;
    expect(await topStock()).toBe(3);

    // The shirt is deleted outright; the top is still in the shop.
    await Product.deleteOne({ _id: productId });

    const res = await (await signedIn())
      .patch(`/api/v1/admin/orders/${placed.body.order.orderNumber}/status`)
      .send({ status: "CANCELLED" });

    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe("CANCELLED");
    expect(res.body.stockNotReturned).toEqual([{ name: "Linen Shirt", size: "M", colour: "Navy", quantity: 1 }]);
    expect(res.body.order.statusHistory.at(-1).note).toBe(
      "Not put back in stock, as the product or that size and colour was removed: Linen Shirt (M, Navy) × 1.",
    );
    expect(await topStock()).toBe(5);
  });

  it("shows an order placed before checkout asked for the zone and one address", async () => {
    // Stored the way orders were before 7 Dec 2026: the address in parts, paid by eSewa.
    await Order.collection.insertOne({
      orderNumber: "CS-261205-0001",
      idempotencyKey: randomUUID(),
      idempotencyFingerprint: "old",
      status: "CONFIRMED",
      source: "WEBSITE",
      customer: {
        fullName: "Hari Gurung",
        phone: "9801234567",
        province: "Gandaki",
        district: "Kaski",
        municipality: "Pokhara Metropolitan City",
        ward: 6,
        tole: "Lakeside",
        landmark: "the boat station",
        instructions: "Call before coming",
      },
      paymentMethod: "esewa",
      items: [],
      subtotal: 1000,
      deliveryFee: 200,
      discount: 0,
      total: 1200,
      statusHistory: [],
      createdAt: new Date("2026-12-05T06:00:00Z"),
      updatedAt: new Date("2026-12-05T06:00:00Z"),
    });
    const agent = await signedIn();

    expect((await agent.get("/api/v1/admin/orders")).body.orders[0]).toMatchObject({ zone: "OUTSIDE_VALLEY", paymentMethod: "online" });
    expect((await agent.get("/api/v1/admin/orders/CS-261205-0001")).body.order.customer).toEqual({
      fullName: "Hari Gurung",
      phone: "9801234567",
      zone: "OUTSIDE_VALLEY",
      address: "Lakeside, Pokhara Metropolitan City-6, Kaski, Gandaki Province, near the boat station. Call before coming",
      paymentMethod: "online",
    });

    // Its status still changes.
    const shipped = await agent.patch("/api/v1/admin/orders/CS-261205-0001/status").send({ status: "SHIPPED" });
    expect(shipped.status).toBe(200);
    expect(shipped.body.order).toMatchObject({ status: "SHIPPED", customer: { zone: "OUTSIDE_VALLEY" } });

    const lookup = await request(app).post("/api/v1/orders/lookup").send({ orderNumber: "CS-261205-0001", phone: "9801234567" });
    expect(lookup.body.order).toMatchObject({ deliveryArea: "Outside Kathmandu Valley", paymentMethod: "online" });
  });
});
