
import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Counter, Order } from "../src/modules/orders/order.model.js";
import { Product } from "../src/modules/products/product.model.js";
import { useTestDatabase } from "./setup-db.js";

useTestDatabase();

const app = createApp({
  NODE_ENV: "test",
  CORS_ORIGINS: ["http://localhost:3000"],
});

const customer = {
  fullName: "Sita Sharma",
  phone: "98-4123 4567",
  province: "Bagmati",
  district: "Kathmandu",
  municipality: "Kathmandu Metropolitan City",
  ward: 3,
  tole: "Thamel Marg",
  paymentMethod: "cod",
};

async function seedProducts() {
  const shirt = await Product.create({
    name: "Linen Shirt",
    slug: "linen-shirt",
    sku: "T-SHIRT-1",
    category: {
      slug: "men-shirts",
      name: "Shirts",
    },
    sellingPrice: 1000,
    originalPrice: 1200,
    images: [
      {
        url: "/images/products/shirt.jpg",
        alt: "Linen shirt",
      },
    ],
    colours: [
      {
        name: "Navy",
        hex: "#24324A",
      },
    ],
    sizes: ["M", "L"],
    variants: [
      {
        sku: "T-SHIRT-1-M",
        size: "M",
        colour: "Navy",
        stock: 1,
      },
      {
        sku: "T-SHIRT-1-L",
        size: "L",
        colour: "Navy",
        stock: 5,
        price: 1100,
      },
    ],
    availability: "ACTIVE",
  });

  await Product.create({
    name: "Secret Draft",
    slug: "secret-draft",
    sku: "T-DRAFT-1",
    category: {
      slug: "men-shirts",
      name: "Shirts",
    },
    sellingPrice: 500,
    sizes: ["M"],
    variants: [
      {
        sku: "T-DRAFT-1-M",
        size: "M",
        colour: "Black",
        stock: 9,
      },
    ],
    availability: "DRAFT",
  });

  const [m, l] = shirt.variants;

  return {
    productId: shirt.id as string,
    m: m!._id.toString(),
    l: l!._id.toString(),
  };
}

function placeOrder(
  items: object[],
  key = randomUUID(),
  body: object = {},
) {
  return request(app)
    .post("/api/v1/orders")
    .set("Idempotency-Key", key)
    .send({
      customer,
      items,
      ...body,
    });
}

async function stockOf(variantId: string) {
  const product = await Product.findOne({
    "variants._id": variantId,
  }).lean();

  return product!.variants.find(
    (v) => v._id.toString() === variantId,
  )!.stock;
}

let ids: Awaited<ReturnType<typeof seedProducts>>;

beforeEach(async () => {
  await Promise.all([
    Product.deleteMany({}),
    Order.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  ids = await seedProducts();
});

describe("GET /api/v1/products", () => {
  it("lists published products in the storefront shape and hides drafts", async () => {
    const res = await request(app).get("/api/v1/products");

    expect(res.status).toBe(200);

    expect(
      res.body.products.map((p: { slug: string }) => p.slug),
    ).toEqual(["linen-shirt"]);

    const [shirt] = res.body.products;

    expect(shirt).toMatchObject({
      id: ids.productId,
      categorySlug: "men-shirts",
      sellingPrice: 1000,
      flags: {
        onSale: true,
      },
    });

    expect(shirt.variants[1]).toMatchObject({
      id: ids.l,
      size: "L",
      stock: 5,
      price: 1100,
    });
  });

  it("returns one product by slug, and 404 for drafts and unknown slugs", async () => {
    expect(
      (await request(app).get("/api/v1/products/linen-shirt")).body.product.name,
    ).toBe("Linen Shirt");

    expect(
      (await request(app).get("/api/v1/products/secret-draft")).status,
    ).toBe(404);

    expect(
      (await request(app).get("/api/v1/products/nope")).status,
    ).toBe(404);
  });
});

describe("POST /api/v1/orders", () => {
  it("creates the order with server prices, a daily order number and reserved stock", async () => {
    const res = await placeOrder([
      {
        productId: ids.productId,
        variantId: ids.l,
        quantity: 2,
        unitPrice: 1100,
      },
    ]);

    expect(res.status).toBe(201);

    const { order } = res.body;

    expect(order.orderNumber).toMatch(/^CS-\d{6}-0001$/);

    expect(order).toMatchObject({
      status: "PENDING",
      subtotal: 2200,
      deliveryFee: 100,
      total: 2300,
    });

    expect(order.customer.phone).toBe("9841234567");

    expect(order.items[0]).toMatchObject({
      name: "Linen Shirt",
      size: "L",
      quantity: 2,
      unitPrice: 1100,
    });

    expect(await stockOf(ids.l)).toBe(3);

    const second = await placeOrder([
      {
        productId: ids.productId,
        variantId: ids.l,
        quantity: 1,
        unitPrice: 1100,
      },
    ]);

    expect(second.body.order.orderNumber).toMatch(/-0002$/);
  });

  it("returns the same order for a repeated submit without taking stock twice", async () => {
    const key = randomUUID();

    const items = [
      {
        productId: ids.productId,
        variantId: ids.l,
        quantity: 1,
        unitPrice: 1100,
      },
    ];

    const first = await placeOrder(items, key);
    const again = await placeOrder(items, key);

    expect(first.status).toBe(201);
    expect(again.status).toBe(200);

    expect(again.body.order.orderNumber).toBe(
      first.body.order.orderNumber,
    );

    expect(await stockOf(ids.l)).toBe(4);
    expect(await Order.countDocuments()).toBe(1);
  });

  it("rejects the same idempotency key when the order items change", async () => {
    const key = randomUUID();

    const firstItems = [
      {
        productId: ids.productId,
        variantId: ids.l,
        quantity: 1,
        unitPrice: 1100,
      },
    ];

    const changedItems = [
      {
        productId: ids.productId,
        variantId: ids.l,
        quantity: 2,
        unitPrice: 1100,
      },
    ];

    const first = await placeOrder(firstItems, key);
    const second = await placeOrder(changedItems, key);

    expect(first.status).toBe(201);

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("IDEMPOTENCY_KEY_REUSED");

    // Only the first order should exist.
    expect(await Order.countDocuments()).toBe(1);

    // Only the first order's quantity should have been deducted.
    expect(await stockOf(ids.l)).toBe(4);
  });

  it("rejects the same idempotency key when customer details change", async () => {
    const key = randomUUID();

    const items = [
      {
        productId: ids.productId,
        variantId: ids.l,
        quantity: 1,
        unitPrice: 1100,
      },
    ];

    const first = await placeOrder(items, key);

    const changedCustomer = {
      ...customer,
      fullName: "Ram Sharma",
      phone: "9800000000",
    };

    const second = await placeOrder(items, key, {
      customer: changedCustomer,
    });

    expect(first.status).toBe(201);

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("IDEMPOTENCY_KEY_REUSED");

    expect(await Order.countDocuments()).toBe(1);
    expect(await stockOf(ids.l)).toBe(4);
  });

  it("handles simultaneous identical requests with the same idempotency key", async () => {
    const key = randomUUID();

    const items = [
      {
        productId: ids.productId,
        variantId: ids.l,
        quantity: 1,
        unitPrice: 1100,
      },
    ];

    const results = await Promise.all([
      placeOrder(items, key),
      placeOrder(items, key),
    ]);

    // One request creates the order; the other receives the existing order.
    expect(results.map((result) => result.status).sort()).toEqual([
      200,
      201,
    ]);

    expect(results[0]!.body.order.orderNumber).toBe(
      results[1]!.body.order.orderNumber,
    );

    expect(await Order.countDocuments()).toBe(1);

    // Stock must only be deducted once.
    expect(await stockOf(ids.l)).toBe(4);
  });

  it("refuses lines that are out of stock or re-priced, and changes nothing", async () => {
    const res = await placeOrder([
      {
        productId: ids.productId,
        variantId: ids.m,
        quantity: 2,
        unitPrice: 1000,
      },
      {
        productId: ids.productId,
        variantId: ids.l,
        quantity: 1,
        unitPrice: 999,
      },
    ]);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CART_CHANGED");

    expect(res.body.error.details.problems).toEqual([
      {
        variantId: ids.m,
        name: "Linen Shirt",
        reason: "OUT_OF_STOCK",
        available: 1,
      },
      {
        variantId: ids.l,
        name: "Linen Shirt",
        reason: "PRICE_CHANGED",
        unitPrice: 1100,
      },
    ]);

    expect(await stockOf(ids.m)).toBe(1);
    expect(await stockOf(ids.l)).toBe(5);
    expect(await Order.countDocuments()).toBe(0);
  });

  it("sells the last unit to only one of two simultaneous shoppers", async () => {
    const items = [
      {
        productId: ids.productId,
        variantId: ids.m,
        quantity: 1,
        unitPrice: 1000,
      },
    ];

    const results = await Promise.all([
      placeOrder(items),
      placeOrder(items),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);

    expect(await stockOf(ids.m)).toBe(0);
    expect(await Order.countDocuments()).toBe(1);
  });

  it("charges delivery by zone: free in the valley over Rs. 3,000, Rs. 200 outside", async () => {
    const big = [
      {
        productId: ids.productId,
        variantId: ids.l,
        quantity: 3,
        unitPrice: 1100,
      },
    ];

    expect(
      (await placeOrder(big)).body.order.deliveryFee,
    ).toBe(0);

    const outside = await placeOrder(
      [
        {
          ...big[0]!,
          quantity: 2,
        },
      ],
      randomUUID(),
      {
        customer: {
          ...customer,
          province: "Gandaki",
          district: "Kaski",
        },
      },
    );

    expect(outside.body.order.deliveryFee).toBe(200);
  });

  it("rejects drafts, bad input and a missing idempotency key", async () => {
    const draft = await Product.findOne({
      slug: "secret-draft",
    });

    const unavailable = await placeOrder([
      {
        productId: draft!.id,
        variantId: draft!.variants[0]!._id.toString(),
        quantity: 1,
        unitPrice: 500,
      },
    ]);

    expect(unavailable.status).toBe(409);

    expect(
      unavailable.body.error.details.problems[0].reason,
    ).toBe("UNAVAILABLE");

    const invalid = await placeOrder(
      [],
      randomUUID(),
      {
        customer: {
          ...customer,
          phone: "12345",
          district: "Kaski",
        },
      },
    );

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");

    const noKey = await request(app)
      .post("/api/v1/orders")
      .send({
        customer,
        items: [
          {
            productId: ids.productId,
            variantId: ids.l,
            quantity: 1,
            unitPrice: 1100,
          },
        ],
      });

    expect(noKey.status).toBe(400);
  });
});
