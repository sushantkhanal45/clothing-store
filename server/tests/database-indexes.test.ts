import type mongoose from "mongoose";
import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./setup-db.js";

const { buildIndexes } = await import("../src/config/database.js");
const { Order } = await import("../src/modules/orders/order.model.js");
const { Product } = await import("../src/modules/products/product.model.js");

useTestDatabase();

const indexes = async (collection: mongoose.Collection) => Object.fromEntries((await collection.indexes()).map((index) => [index.name, index]));

describe("building the indexes", () => {
  it("builds every index the schemas declare, and logs one that duplicates block, without failing", async () => {
    // A database the live API set up on its own: no indexes, and two products already sharing a slug.
    await Promise.all([Order.collection.dropIndexes(), Product.collection.dropIndexes()]);
    await Product.collection.insertMany([
      { slug: "linen-shirt", sku: "LS-1" },
      { slug: "linen-shirt", sku: "LS-2" },
    ]);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await buildIndexes();

    const orders = await indexes(Order.collection);
    expect(Object.keys(orders)).toEqual(expect.arrayContaining(["orderNumber_1", "idempotencyKey_1", "status_1", "customer.phone_1", "createdAt_-1"]));
    expect(orders.idempotencyKey_1.unique).toBe(true);

    const products = await indexes(Product.collection);
    expect(Object.keys(products)).toEqual(expect.arrayContaining(["sku_1", "availability_1", "category.slug_1_availability_1", "variants.sku_1"]));
    expect(products.slug_1).toBeUndefined();
    expect(log).toHaveBeenCalledWith(expect.stringContaining(`couldn't build the index {"slug":1} on products`));
    log.mockRestore();
  });
});
