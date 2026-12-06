import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Counter, Order } from "../src/modules/orders/order.model.js";
import { saveOrder, WEBSITE_ORDERS_PER_PHONE } from "../src/modules/orders/order.service.js";
import { Product } from "../src/modules/products/product.model.js";
import { useTestDatabase } from "./setup-db.js";

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });

const PHONE = "9841234567";
let shirt: { id: string; variantId: string };

beforeEach(async () => {
  await Promise.all([Product.deleteMany({}), Order.deleteMany({}), Counter.deleteMany({})]);
  const product = await Product.create({
    name: "Linen Shirt",
    slug: "linen-shirt",
    sku: "LINEN-SHIRT",
    source: "CLIENT",
    category: { slug: "men-shirts", name: "Shirts" },
    sellingPrice: 1000,
    sizes: ["M"],
    variants: [{ sku: "LINEN-SHIRT-M", size: "M", colour: "Navy", stock: 50 }],
    availability: "ACTIVE",
  });
  shirt = { id: product.id, variantId: product.variants[0]!._id.toString() };
});

const customer = (phone = PHONE) => ({
  fullName: "Sita Sharma",
  phone,
  zone: "INSIDE_VALLEY" as const,
  address: "Thamel Marg, ward 3, Kathmandu",
  paymentMethod: "cod" as const,
});

const placeOrder = (phone = PHONE, key = randomUUID()) =>
  request(app)
    .post("/api/v1/orders")
    .set("Idempotency-Key", key)
    .send({ customer: customer(phone), items: [{ productId: shirt.id, variantId: shirt.variantId, quantity: 1, unitPrice: 1000 }] });

const stockLeft = async () => (await Product.findById(shirt.id).lean())!.variants[0]!.stock;

describe("website orders per mobile number", () => {
  it("allows 3 in 24 hours, then says why and holds back no stock", async () => {
    expect(WEBSITE_ORDERS_PER_PHONE).toBe(3);
    for (let i = 0; i < 3; i++) expect((await placeOrder()).status).toBe(201);

    const refused = await placeOrder();
    expect(refused.status).toBe(429);
    expect(refused.body.error.code).toBe("PHONE_ORDER_LIMIT");
    expect(refused.body.error.message).toBe(
      "You've already placed 3 orders in the last 24 hours with this mobile number. To order more, message us on WhatsApp.",
    );
    expect(await Order.countDocuments()).toBe(3);
    expect(await stockLeft()).toBe(47);

    // Another number isn't affected.
    expect((await placeOrder("9812345678")).status).toBe(201);
  });

  it("still returns an order already placed when the checkout sends it again", async () => {
    const keys = [randomUUID(), randomUUID(), randomUUID()];
    for (const key of keys) expect((await placeOrder(PHONE, key)).status).toBe(201);

    const again = await placeOrder(PHONE, keys[2]);
    expect(again.status).toBe(200);
    expect(await Order.countDocuments()).toBe(3);
  });

  it("leaves out cancelled orders and orders older than 24 hours", async () => {
    for (let i = 0; i < 3; i++) expect((await placeOrder()).status).toBe(201);
    const [first, second] = await Order.find().sort({ createdAt: 1 });

    await Order.updateOne({ _id: first!._id }, { status: "CANCELLED" });
    expect((await placeOrder()).status).toBe(201);
    expect((await placeOrder()).status).toBe(429);

    await Order.collection.updateOne({ _id: second!._id }, { $set: { createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) } });
    expect((await placeOrder()).status).toBe(201);
  });

  it("doesn't count or limit orders the admin enters", async () => {
    for (let i = 0; i < 4; i++) {
      await Order.create({
        orderNumber: `CS-261206-90${i}`,
        idempotencyKey: randomUUID(),
        idempotencyFingerprint: "admin",
        source: "WHATSAPP",
        customer: customer(),
        paymentMethod: "cod",
        items: [],
        subtotal: 1000,
        deliveryFee: 0,
        discount: 0,
        total: 1000,
      });
    }
    for (let i = 0; i < 3; i++) expect((await placeOrder()).status).toBe(201);
    expect((await placeOrder()).status).toBe(429);

    // An admin order is saved whatever the website count is.
    const product = (await Product.findById(shirt.id).lean())!;
    const variant = product.variants[0]!;
    const { created } = await saveOrder({
      idempotencyKey: randomUUID(),
      fingerprint: "admin",
      source: "PHONE",
      customer: customer() as never,
      items: [{ product: product._id, variantId: variant._id, sku: variant.sku, slug: product.slug, name: product.name, size: variant.size, colour: variant.colour, quantity: 1, unitPrice: 1000, lineTotal: 1000, image: undefined }],
      subtotal: 1000,
      deliveryFee: 0,
      discount: 0,
      placed: {},
    });
    expect(created).toBe(true);
  });

  it("can't be got round by sending several orders at once", async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => placeOrder()));
    const statuses = results.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 201, 201, 429, 429, 429]);
    expect(await Order.countDocuments()).toBe(3);
    expect(await stockLeft()).toBe(47);
  });
});
