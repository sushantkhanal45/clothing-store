import { randomUUID } from "node:crypto";
import { DEFAULT_CATEGORIES, storeSettings } from "@clothing-store/shared";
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

const customer = (zone: string, paymentMethod = "cod") => ({
  fullName: "Sita Sharma",
  phone: "9841234567",
  zone,
  address: "Main Road, Metropolitan City-3",
  paymentMethod,
});

const delivery = {
  insideValleyFee: 150,
  outsideValleyFee: 250,
  freeInsideValleyOver: 5000,
  insideValleyTime: "Next working day",
  outsideValleyTime: "2 to 4 working days",
};

let passwordHash: string;
let shirt: { productId: string; variantId: string };

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  await Promise.all([Product.deleteMany({}), Order.deleteMany({}), Counter.deleteMany({}), Admin.deleteMany({}), StoreSetting.deleteMany({})]);
  const product = await Product.create({
    name: "Linen Shirt",
    slug: "linen-shirt",
    sku: "LINEN",
    source: "CLIENT",
    category: { slug: "men-shirts", name: "Shirts" },
    sellingPrice: 1000,
    sizes: ["M"],
    variants: [{ sku: "LINEN-M", size: "M", colour: "White", stock: 10 }],
    availability: "ACTIVE",
  });
  shirt = { productId: product.id, variantId: product.variants[0]!._id.toString() };
  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

async function signedIn() {
  const agent = request.agent(app);
  expect((await agent.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD })).status).toBe(200);
  return agent;
}

/** Places an order for `quantity` shirts at Rs. 1,000 each. */
const order = (body: { zone: string; quantity?: number; paymentMethod?: string; deliveryFee?: number }) =>
  request(app)
    .post("/api/v1/orders")
    .set("Idempotency-Key", randomUUID())
    .send({
      customer: customer(body.zone, body.paymentMethod),
      items: [{ ...shirt, quantity: body.quantity ?? 1, unitPrice: 1000 }],
      ...(body.deliveryFee === undefined ? {} : { deliveryFee: body.deliveryFee }),
    });

const stockLeft = async () => (await Product.findById(shirt.productId).lean())!.variants[0]!.stock;

describe("settings: delivery charges", () => {
  it("uses the starting fees and every way to pay until the owner saves their own", async () => {
    const shop = await request(app).get("/api/v1/store");
    expect(shop.body).toEqual({ store: null, delivery: storeSettings.delivery, paymentMethods: ["cod", "online"], announcements: [], categories: DEFAULT_CATEGORIES });
    const admin = (await (await signedIn()).get("/api/v1/admin/settings")).body.settings;
    expect(admin).toMatchObject({ delivery: storeSettings.delivery, paymentMethods: ["cod", "online"] });
  });

  it("saves new fees, shows them to the shop and charges them on orders", async () => {
    const agent = await signedIn();
    const saved = await agent.patch("/api/v1/admin/settings").send({ delivery: { ...delivery, insideValleyTime: "  Next working day " } });
    expect(saved.status).toBe(200);
    expect(saved.body.settings).toMatchObject({ delivery, updatedBy: "Store Owner" });
    expect((await request(app).get("/api/v1/store")).body.delivery).toEqual(delivery);

    const valley = await order({ zone: "INSIDE_VALLEY", deliveryFee: 150 });
    expect(valley.status).toBe(201);
    expect(valley.body.order).toMatchObject({ subtotal: 1000, deliveryFee: 150, total: 1150 });
    expect((await order({ zone: "OUTSIDE_VALLEY", deliveryFee: 250 })).body.order).toMatchObject({ deliveryFee: 250, total: 1250 });
    // Rs. 5,000 reaches the new free-delivery amount.
    expect((await order({ zone: "INSIDE_VALLEY", quantity: 5, deliveryFee: 0 })).body.order).toMatchObject({ deliveryFee: 0, total: 5000 });
  });

  it("can stop offering free delivery", async () => {
    const agent = await signedIn();
    await agent.patch("/api/v1/admin/settings").send({ delivery: { ...delivery, freeInsideValleyOver: null } });
    expect((await request(app).get("/api/v1/store")).body.delivery.freeInsideValleyOver).toBeNull();
    const big = await order({ zone: "INSIDE_VALLEY", quantity: 6, deliveryFee: 150 });
    expect(big.body.order).toMatchObject({ subtotal: 6000, deliveryFee: 150, total: 6150 });
  });

  it("refuses an order whose delivery charge changed after the checkout loaded, and takes it at the new charge", async () => {
    const agent = await signedIn();
    await agent.patch("/api/v1/admin/settings").send({ delivery });

    // The shopper's checkout still showed the old Rs. 100.
    const stale = await order({ zone: "INSIDE_VALLEY", deliveryFee: 100 });
    expect(stale.status).toBe(409);
    expect(stale.body.error).toMatchObject({ code: "DELIVERY_CHANGED", details: { deliveryFee: 150 } });
    expect(await Order.countDocuments()).toBe(0);
    expect(await stockLeft()).toBe(10);

    expect((await order({ zone: "INSIDE_VALLEY", deliveryFee: 150 })).status).toBe(201);
    // Older checkout pages that don't send a charge are still charged the current one.
    expect((await order({ zone: "INSIDE_VALLEY" })).body.order.deliveryFee).toBe(150);
  });
});

describe("settings: ways to pay", () => {
  it("turns ways to pay off, and refuses orders paid a way that's off", async () => {
    const agent = await signedIn();
    const both = await agent.patch("/api/v1/admin/settings").send({ paymentMethods: ["online", "cod", "online"] });
    expect(both.status).toBe(200);
    // Once each, in the shop's order.
    expect(both.body.settings.paymentMethods).toEqual(["cod", "online"]);

    expect((await agent.patch("/api/v1/admin/settings").send({ paymentMethods: ["online"] })).body.settings.paymentMethods).toEqual(["online"]);
    expect((await request(app).get("/api/v1/store")).body.paymentMethods).toEqual(["online"]);

    const cash = await order({ zone: "INSIDE_VALLEY", paymentMethod: "cod", deliveryFee: 100 });
    expect(cash.status).toBe(409);
    expect(cash.body.error).toMatchObject({ code: "PAYMENT_UNAVAILABLE", details: { paymentMethods: ["online"] } });
    expect(await stockLeft()).toBe(10);

    expect((await order({ zone: "INSIDE_VALLEY", paymentMethod: "online", deliveryFee: 100 })).status).toBe(201);
  });

  it("reads ways to pay saved before 7 Dec 2026: eSewa and Khalti are online payment", async () => {
    await StoreSetting.collection.insertOne({ _id: "store" as never, paymentMethods: ["cod", "esewa", "khalti"] });
    expect((await request(app).get("/api/v1/store")).body.paymentMethods).toEqual(["cod", "online"]);

    await StoreSetting.collection.updateOne({ _id: "store" as never }, { $set: { paymentMethods: ["khalti"] } });
    expect((await request(app).get("/api/v1/store")).body.paymentMethods).toEqual(["online"]);
    expect((await order({ zone: "INSIDE_VALLEY", paymentMethod: "online", deliveryFee: 100 })).status).toBe(201);

    // They can't be chosen any more.
    const agent = await signedIn();
    expect((await agent.patch("/api/v1/admin/settings").send({ paymentMethods: ["esewa"] })).status).toBe(400);
    expect((await order({ zone: "INSIDE_VALLEY", paymentMethod: "esewa", deliveryFee: 100 })).status).toBe(400);
  });

  it("keeps the fees and ways to pay apart from the other settings", async () => {
    const agent = await signedIn();
    await agent.patch("/api/v1/admin/settings").send({ delivery, paymentMethods: ["cod"] });
    await agent.patch("/api/v1/admin/settings").send({ showDemoProducts: false });
    expect((await agent.get("/api/v1/admin/settings")).body.settings).toMatchObject({ delivery, paymentMethods: ["cod"], showDemoProducts: false });
  });

  it("explains wrong fees or ways to pay and saves nothing", async () => {
    const agent = await signedIn();
    const res = await agent.patch("/api/v1/admin/settings").send({
      delivery: { ...delivery, insideValleyFee: -5, outsideValleyFee: 99.5, freeInsideValleyOver: 0, outsideValleyTime: "" },
      paymentMethods: [],
    });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((issue: { path: (string | number)[] }) => issue.path.join("."));
    expect(fields).toEqual(
      expect.arrayContaining(["delivery.insideValleyFee", "delivery.outsideValleyFee", "delivery.freeInsideValleyOver", "delivery.outsideValleyTime", "paymentMethods"]),
    );
    expect((await agent.patch("/api/v1/admin/settings").send({ paymentMethods: ["paypal"] })).status).toBe(400);
    expect((await agent.patch("/api/v1/admin/settings").send({ delivery: { ...delivery, insideValleyFee: "150" } })).status).toBe(400);

    expect((await request(app).get("/api/v1/store")).body).toMatchObject({ delivery: storeSettings.delivery, paymentMethods: ["cod", "online"] });
    expect((await request(app).patch("/api/v1/admin/settings").send({ delivery })).status).toBe(401);
  });
});
