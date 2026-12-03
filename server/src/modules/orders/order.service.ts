import {
  createOrderSchema,
  deliveryFee,
  orderLookupSchema,
  phoneDigits,
  storeSettings,
  type OrderConflictDetails,
  type OrderLookup,
  type OrderProblem,
  type PlacedOrder,
} from "@clothing-store/shared";
import mongoose, { type ClientSession } from "mongoose";
import type { z } from "zod";
import { AppError } from "../../core/errors/app-error.js";
import { Product, type ProductRecord } from "../products/product.model.js";
import { getStoreSettings } from "../settings/settings.service.js";
import { Counter, Order, type OrderRecord } from "./order.model.js";

export type CreateOrderData = z.output<typeof createOrderSchema>;

/** 409 listing the cart lines that can't be ordered as they are, so the storefront can fix the cart. */
function cartChanged(problems: OrderProblem[]) {
  return new AppError(409, "Some items in your cart have changed", "CART_CHANGED", { problems } satisfies OrderConflictDetails["CART_CHANGED"]);
}

/**
 * Creates an order:
 * 1. A repeat of the same checkout (same idempotency key) returns the first order.
 * 2. The way to pay, prices, availability, stock and the delivery charge are checked against
 *    the database and the store's settings. The browser's prices and delivery charge are only
 *    used to spot changes the shopper hasn't seen yet.
 * 3. In one transaction: stock is reserved for every line (an atomic decrement that only
 *    succeeds while enough is left, so two shoppers can't both buy the last one), the
 *    order number is allocated and the order is saved. Any failure rolls it all back.
 */
export async function createOrder(idempotencyKey: string, data: CreateOrderData): Promise<{ order: PlacedOrder; created: boolean }> {
  const existing = await Order.findOne({ idempotencyKey }).lean<OrderRecord>();
  if (existing) return { order: toPlacedOrder(existing), created: false };

  const lines = mergeLines(data.items);
  const [products, { showDemoProducts, delivery, paymentMethods }] = await Promise.all([
    Product.find({ _id: { $in: lines.map((line) => line.productId) } }).lean<ProductRecord[]>(),
    getStoreSettings(),
  ]);

  // Turned off in the admin since the checkout loaded.
  if (!paymentMethods.includes(data.customer.paymentMethod)) {
    throw new AppError(409, "That way to pay isn't available any more", "PAYMENT_UNAVAILABLE", { paymentMethods } satisfies OrderConflictDetails["PAYMENT_UNAVAILABLE"]);
  }

  const problems: OrderProblem[] = [];
  const items = lines.flatMap((line) => {
    const product = products.find((p) => p._id.toString() === line.productId);
    const variant = product?.variants.find((v) => v._id.toString() === line.variantId);
    // Demo products can't be bought once hidden (e.g. still in a cart from before the handover).
    if (!product || !variant || product.availability !== "ACTIVE" || (product.source === "DEMO" && !showDemoProducts)) {
      problems.push({ variantId: line.variantId, name: product?.name ?? "An item", reason: "UNAVAILABLE" });
      return [];
    }
    const unitPrice = variant.price ?? product.sellingPrice;
    if (variant.stock < line.quantity) {
      problems.push({ variantId: line.variantId, name: product.name, reason: "OUT_OF_STOCK", available: variant.stock });
    } else if (unitPrice !== line.unitPrice) {
      problems.push({ variantId: line.variantId, name: product.name, reason: "PRICE_CHANGED", unitPrice });
    }
    const image = product.images[0];
    return [
      {
        product: product._id,
        variantId: variant._id,
        sku: variant.sku,
        slug: product.slug,
        name: product.name,
        size: variant.size,
        colour: variant.colour,
        quantity: line.quantity,
        unitPrice,
        lineTotal: unitPrice * line.quantity,
        image: image?.url ? { url: image.url, alt: image.alt } : undefined,
      },
    ];
  });
  if (problems.length > 0) throw cartChanged(problems);

  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const fee = deliveryFee(subtotal, data.customer.district, delivery) ?? delivery.outsideValleyFee;
  // The store changed its delivery charges since the checkout loaded: never charge what the shopper didn't see.
  if (data.deliveryFee !== undefined && data.deliveryFee !== fee) {
    throw new AppError(409, "The delivery charge has changed", "DELIVERY_CHANGED", { deliveryFee: fee } satisfies OrderConflictDetails["DELIVERY_CHANGED"]);
  }

  const session = await mongoose.startSession();
  try {
    let saved: OrderRecord | undefined;
    await session.withTransaction(async () => {
      for (const item of items) {
        const result = await Product.updateOne(
          {
            _id: item.product,
            availability: "ACTIVE",
            variants: { $elemMatch: { _id: item.variantId, stock: { $gte: item.quantity } } },
          },
          { $inc: { "variants.$.stock": -item.quantity } },
          { session },
        );
        // Someone else bought it between the check above and now.
        if (result.modifiedCount !== 1) {
          throw cartChanged([{ variantId: item.variantId.toString(), name: item.name, reason: "OUT_OF_STOCK" }]);
        }
      }
      const orderNumber = await nextOrderNumber(session);
      const [order] = await Order.create(
        [
          {
            orderNumber,
            idempotencyKey,
            customer: data.customer,
            paymentMethod: data.customer.paymentMethod,
            items,
            subtotal,
            deliveryFee: fee,
            total: subtotal + fee,
            statusHistory: [{ status: "PENDING" }],
          },
        ],
        { session },
      );
      saved = order!.toObject() as OrderRecord;
    });
    return { order: toPlacedOrder(saved!), created: true };
  } catch (error) {
    // Two identical submits raced past the first check: return the one that won.
    if (isDuplicateKey(error, "idempotencyKey")) {
      const winner = await Order.findOne({ idempotencyKey }).lean<OrderRecord>();
      if (winner) return { order: toPlacedOrder(winner), created: false };
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

/** The same variant sent twice (e.g. added from two tabs) becomes one line. */
function mergeLines(items: CreateOrderData["items"]) {
  const merged = new Map<string, CreateOrderData["items"][number]>();
  for (const item of items) {
    const current = merged.get(item.variantId);
    merged.set(item.variantId, current ? { ...current, quantity: current.quantity + item.quantity } : { ...item });
  }
  return [...merged.values()];
}

/** CS-261130-0001: store prefix, today's date in Nepal, and a counter that restarts each day. */
async function nextOrderNumber(session: ClientSession): Promise<string> {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", year: "2-digit", month: "2-digit", day: "2-digit" }).formatToParts(
    new Date(),
  );
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const date = `${part("year")}${part("month")}${part("day")}`;
  const counter = await Counter.findOneAndUpdate({ _id: `order:${date}` }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after", session });
  return `${storeSettings.orderPrefix}-${date}-${String(counter.seq).padStart(4, "0")}`;
}

function isDuplicateKey(error: unknown, field: string): boolean {
  const e = error as { code?: number; keyPattern?: Record<string, unknown> } | null;
  return e?.code === 11000 && Boolean(e.keyPattern && field in e.keyPattern);
}

export function toPlacedOrder(record: OrderRecord): PlacedOrder {
  const c = record.customer!; // required by the schema
  return {
    orderNumber: record.orderNumber,
    status: record.status,
    placedAt: record.createdAt.toISOString(),
    idempotencyKey: record.idempotencyKey,
    customer: {
      fullName: c.fullName,
      phone: c.phone,
      province: c.province,
      district: c.district,
      municipality: c.municipality,
      ward: c.ward,
      tole: c.tole,
      landmark: c.landmark ?? undefined,
      instructions: c.instructions ?? undefined,
      paymentMethod: record.paymentMethod as PlacedOrder["customer"]["paymentMethod"],
    },
    items: record.items.map((item) => ({
      productId: item.product.toString(),
      variantId: item.variantId.toString(),
      slug: item.slug,
      name: item.name,
      size: item.size,
      colour: item.colour,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      image: item.image?.url ? { url: item.image.url, alt: item.image.alt ?? item.name } : undefined,
    })),
    subtotal: record.subtotal,
    deliveryFee: record.deliveryFee,
    total: record.total,
  };
}

/**
 * A shopper checking their order (they have no account): the order number and the mobile number
 * it was placed with must both match. A wrong number and a wrong phone get the same answer, so
 * the lookup doesn't tell anyone which order numbers exist.
 */
export async function lookupOrder({ orderNumber, phone }: z.output<typeof orderLookupSchema>): Promise<OrderLookup> {
  const record = await Order.findOne({ orderNumber }).lean<OrderRecord>();
  if (!record || phoneDigits(record.customer!.phone) !== phoneDigits(phone)) {
    throw AppError.notFound("We couldn't find an order with that order number and mobile number. Check both and try again.");
  }
  const c = record.customer!;
  const history = record.statusHistory.map((change) => ({ status: change.status, at: (change.at ?? record.createdAt).toISOString() }));
  return {
    orderNumber: record.orderNumber,
    status: record.status,
    placedAt: record.createdAt.toISOString(),
    history: history.length ? history : [{ status: "PENDING", at: record.createdAt.toISOString() }],
    firstName: c.fullName.trim().split(/\s+/)[0] ?? "",
    deliveryArea: `${c.municipality}, ${c.district}`,
    paymentMethod: record.paymentMethod as OrderLookup["paymentMethod"],
    items: record.items.map((item) => ({
      name: item.name,
      slug: item.slug,
      colour: item.colour,
      size: item.size,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      image: item.image?.url ? { url: item.image.url, alt: item.image.alt ?? item.name } : undefined,
    })),
    subtotal: record.subtotal,
    deliveryFee: record.deliveryFee,
    total: record.total,
  };
}
