import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Counter, Order } from "../src/modules/orders/order.model.js";
import { Product } from "../src/modules/products/product.model.js";
import { useTestDatabase } from "./setup-db.js";

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });

const customer = {
  fullName: "Sita Kumari Sharma",
  phone: "98-4123 4567",
  province: "Bagmati",
  district: "Lalitpur",
  municipality: "Lalitpur Metropolitan City",
  ward: 3,
  tole: "Jhamsikhel Marg",
  landmark: "Near the blue gate",
  paymentMethod: "cod",
};

let orderNumber: string;
beforeEach(async () => {
  await Promise.all([Product.deleteMany({}), Order.deleteMany({}), Counter.deleteMany({})]);
  const shirt = await Product.create({
    name: "Linen Shirt",
    slug: "linen-shirt",
    sku: "T-SHIRT-1",
    category: { slug: "men-shirts", name: "Shirts" },
    sellingPrice: 1000,
    images: [{ url: "/images/products/shirt.jpg", alt: "Linen shirt" }],
    colours: [{ name: "Navy", hex: "#24324A" }],
    sizes: ["M"],
    variants: [{ sku: "T-SHIRT-1-M", size: "M", colour: "Navy", stock: 5 }],
    availability: "ACTIVE",
  });
  const res = await request(app)
    .post("/api/v1/orders")
    .set("Idempotency-Key", randomUUID())
    .send({ customer, items: [{ productId: shirt.id, variantId: shirt.variants[0]!._id.toString(), quantity: 2, unitPrice: 1000 }] });
  expect(res.status).toBe(201);
  orderNumber = res.body.order.orderNumber;
});

const lookup = (body: object) => request(app).post("/api/v1/orders/lookup").send(body);

describe("POST /api/v1/orders/lookup", () => {
  it("shows the order to a shopper with its number and phone, however they're typed", async () => {
    const res = await lookup({ orderNumber: ` #${orderNumber.toLowerCase()} `, phone: "+977 984-1234567" });
    expect(res.status).toBe(200);
    expect(res.body.order).toMatchObject({
      orderNumber,
      status: "PENDING",
      firstName: "Sita",
      deliveryArea: "Lalitpur Metropolitan City, Lalitpur",
      paymentMethod: "cod",
      items: [{ name: "Linen Shirt", slug: "linen-shirt", colour: "Navy", size: "M", quantity: 2, unitPrice: 1000, image: { url: "/images/products/shirt.jpg" } }],
      subtotal: 2000,
    });
    expect(res.body.order.history).toEqual([{ status: "PENDING", at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) }]);
  });

  it("leaves out the address, full name, phone and the shop's notes", async () => {
    await Order.updateOne(
      { orderNumber },
      { $set: { status: "SHIPPED" }, $push: { statusHistory: { $each: [{ status: "CONFIRMED", note: "Customer asked for evening delivery" }, { status: "SHIPPED", note: "Pathao rider Ram" }] } } },
    );
    const res = await lookup({ orderNumber, phone: "9841234567" });
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe("SHIPPED");
    expect(res.body.order.history.map((h: { status: string }) => h.status)).toEqual(["PENDING", "CONFIRMED", "SHIPPED"]);
    const text = JSON.stringify(res.body);
    for (const secret of ["Jhamsikhel", "blue gate", "Sharma", "9841234567", "evening delivery", "Pathao", "idempotency"]) expect(text).not.toContain(secret);
  });

  it("gives the same answer for a wrong phone and an order that doesn't exist", async () => {
    const wrongPhone = await lookup({ orderNumber, phone: "9812345678" });
    const noOrder = await lookup({ orderNumber: "CS-990101-0001", phone: "9841234567" });
    expect(wrongPhone.status).toBe(404);
    expect(noOrder.status).toBe(404);
    expect(wrongPhone.body).toEqual(noOrder.body);
    expect(wrongPhone.body.error.message).toMatch(/couldn't find an order/);
  });

  it("explains a badly typed order number or phone", async () => {
    const res = await lookup({ orderNumber: "12345", phone: "12345" });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((issue: { path: string[] }) => issue.path[0]).sort()).toEqual(["orderNumber", "phone"]);
  });
});
