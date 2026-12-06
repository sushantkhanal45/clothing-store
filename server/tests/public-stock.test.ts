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
const { PUBLIC_STOCK_LIMIT } = await import("../src/modules/products/product.mapper.js");

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });
const PASSWORD = "correct horse battery staple";

let passwordHash: string;
let product: { id: string; variants: { id: string; size: string }[] };

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  await Promise.all([Product.deleteMany({}), Order.deleteMany({}), Counter.deleteMany({}), Admin.deleteMany({})]);
  const created = await Product.create({
    name: "Linen Shirt",
    slug: "linen-shirt",
    sku: "LINEN-SHIRT",
    source: "CLIENT",
    category: { slug: "men-shirts", name: "Shirts" },
    sellingPrice: 1000,
    sizes: ["S", "M", "L", "XL"],
    variants: [
      { sku: "LINEN-SHIRT-S", size: "S", colour: "Navy", stock: 250 },
      { sku: "LINEN-SHIRT-M", size: "M", colour: "Navy", stock: 10 },
      { sku: "LINEN-SHIRT-L", size: "L", colour: "Navy", stock: 3 },
      { sku: "LINEN-SHIRT-XL", size: "XL", colour: "Navy", stock: 0 },
    ],
    availability: "ACTIVE",
  });
  product = { id: created.id, variants: created.variants.map((variant) => ({ id: variant._id.toString(), size: variant.size })) };
  await Admin.create({ name: "Store Owner", email: "owner@example.com", passwordHash, status: "ACTIVE" });
});

const stockBySize = (body: { variants: { size: string; stock: number }[] }) =>
  Object.fromEntries(body.variants.map((variant) => [variant.size, variant.stock]));

const placeOrder = (size: string, quantity: number) =>
  request(app)
    .post("/api/v1/orders")
    .set("Idempotency-Key", randomUUID())
    .send({
      customer: { fullName: "Sita Sharma", phone: "9841234567", zone: "INSIDE_VALLEY", address: "Thamel Marg, ward 3, Kathmandu", paymentMethod: "cod" },
      items: [{ productId: product.id, variantId: product.variants.find((variant) => variant.size === size)!.id, quantity, unitPrice: 1000 }],
    });

describe("stock shoppers see", () => {
  it("is exact up to 10, the most one order line may hold, and 10 above that", async () => {
    expect(PUBLIC_STOCK_LIMIT).toBe(10);
    const shown = { S: 10, M: 10, L: 3, XL: 0 };

    const list = await request(app).get("/api/v1/products");
    expect(stockBySize(list.body.products[0])).toEqual(shown);
    const page = await request(app).get("/api/v1/products/linen-shirt");
    expect(stockBySize(page.body.product)).toEqual(shown);
  });

  it("is exact for the admin", async () => {
    const admin = request.agent(app);
    expect((await admin.post("/api/v1/admin/auth/login").send({ email: "owner@example.com", password: PASSWORD })).status).toBe(200);
    const res = await admin.get(`/api/v1/admin/products/${product.id}`);
    expect(stockBySize(res.body.product)).toEqual({ S: 250, M: 10, L: 3, XL: 0 });
  });

  it("still lets a shopper order as many as one line holds, and says exactly how many are left when it's fewer", async () => {
    expect((await placeOrder("S", 10)).status).toBe(201);

    const tooMany = await placeOrder("L", 5);
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.error.details.problems).toEqual([expect.objectContaining({ reason: "OUT_OF_STOCK", available: 3 })]);
  });
});
