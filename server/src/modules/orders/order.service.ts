
import {
  ADMIN_ORDER_SOURCES,
  createOrderSchema,
  DELIVERY_ZONE_LABELS,
  deliveryFee,
  orderLookupSchema,
  phoneDigits,
  storeSettings,
  toPaymentMethod,
  zoneOfDistrict,
  type CheckoutDetails,
  type OrderConflictDetails,
  type OrderLookup,
  type OrderProblem,
  type OrderSource,
  type PlacedOrder,
} from "@clothing-store/shared";
import { createHash } from "node:crypto";
import mongoose, { type ClientSession } from "mongoose";
import type { z } from "zod";
import { AppError } from "../../core/errors/app-error.js";
import { Product, type ProductRecord } from "../products/product.model.js";
import {
  getStoreSettings,
  shopShowsDemoProducts,
} from "../settings/settings.service.js";
import { Counter, Order, type OrderRecord } from "./order.model.js";

export type CreateOrderData = z.output<typeof createOrderSchema>;

/**
 * Website orders one mobile number may place in 24 hours. Enough for a forgotten item or an
 * order for family, while a prank or a script can hold back only so much stock (nothing is paid
 * until the order is confirmed, whatever the way to pay). Cancelled orders and orders the admin
 * enters don't count.
 */
export const WEBSITE_ORDERS_PER_PHONE = 3;
const PHONE_LIMIT_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Website orders placed with this mobile number in the last 24 hours, cancelled ones left out. */
function recentWebsiteOrders(phone: string, session?: ClientSession): Promise<number> {
  return Order.countDocuments(
    {
      "customer.phone": phone,
      // Orders saved before `source` existed have none, and came from the website.
      source: { $nin: ADMIN_ORDER_SOURCES },
      status: { $ne: "CANCELLED" },
      createdAt: { $gte: new Date(Date.now() - PHONE_LIMIT_WINDOW_MS) },
    },
    { session },
  );
}

const phoneLimitReached = () =>
  new AppError(
    429,
    `You've already placed ${WEBSITE_ORDERS_PER_PHONE} orders in the last 24 hours with this mobile number. To order more, message us on WhatsApp.`,
    "PHONE_ORDER_LIMIT",
    { limit: WEBSITE_ORDERS_PER_PHONE },
  );

/** One order line as sent: which size/colour, how many, and the price the buyer was shown. */
export type OrderLineInput = CreateOrderData["items"][number];

/** 409 listing the lines that can't be ordered as they are. */
function cartChanged(
  problems: OrderProblem[],
  message = "Some items in your cart have changed",
) {
  return new AppError(
    409,
    message,
    "CART_CHANGED",
    { problems } satisfies OrderConflictDetails["CART_CHANGED"],
  );
}

/**
 * Recursively sorts object keys to ensure equivalent checkout data
 * always produces the same JSON representation.
 */
function sortObjectKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortObjectKeys);
  }

  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, sortObjectKeys(item)]),
    );
  }

  return value;
}

/**
 * Creates a SHA-256 fingerprint of the meaningful order data.
 * Duplicate variant lines are merged before hashing.
 */
export function orderFingerprint(
  data: { items: OrderLineInput[] } & Record<string, unknown>,
): string {
  const items = mergeLines(data.items)
    .map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    }))
    .sort((a, b) => a.variantId.localeCompare(b.variantId));

  const canonicalPayload = JSON.stringify(
    sortObjectKeys({ ...data, items }),
  );

  return createHash("sha256")
    .update(canonicalPayload)
    .digest("hex");
}

/**
 * Prevents an idempotency key from being reused for a different checkout.
 * Older orders without a fingerprint remain replayable for compatibility.
 */
function assertSameCheckout(
  existing: OrderRecord,
  fingerprint: string,
): void {
  if (!existing.idempotencyFingerprint) {
    return;
  }

  if (existing.idempotencyFingerprint !== fingerprint) {
    throw new AppError(
      409,
      "This checkout key has already been used for a different order. Please start a new checkout.",
      "IDEMPOTENCY_KEY_REUSED",
    );
  }
}

/**
 * The order already saved with this idempotency key (a repeated request), or null.
 * A key used for different order data is rejected.
 */
export async function findOrderWithKey(
  idempotencyKey: string,
  fingerprint: string,
): Promise<OrderRecord | null> {
  const existing = await Order.findOne({ idempotencyKey }).lean<OrderRecord>();

  if (existing) {
    assertSameCheckout(existing, fingerprint);
  }

  return existing;
}

/**
 * Creates an order:
 * 1. Repeated identical checkouts return the original order.
 * 2. Reusing a key with different checkout data is rejected.
 * 3. Prices, availability, stock, payment method and delivery charges
 *    are checked against the database.
 * 4. Stock reservation, order number allocation and order creation
 *    happen in one transaction.
 */
export async function createOrder(
  idempotencyKey: string,
  data: CreateOrderData,
): Promise<{ order: PlacedOrder; created: boolean }> {
  const fingerprint = orderFingerprint({
    customer: data.customer,
    deliveryFee: data.deliveryFee ?? null,
    items: data.items,
  });

  const lines = mergeLines(data.items);

  // All at once, as each is a trip to the database; the order already placed with this key is
  // looked up alongside what a new one needs.
  const [existing, products, { delivery, paymentMethods }, showsDemoProducts, recentOrders] =
    await Promise.all([
      findOrderWithKey(idempotencyKey, fingerprint),
      findProducts(lines),
      getStoreSettings(),
      shopShowsDemoProducts(),
      recentWebsiteOrders(data.customer.phone),
    ]);

  // Return the existing order only if the checkout payload matches.
  if (existing) {
    return {
      order: toPlacedOrder(existing),
      created: false,
    };
  }

  // Checked first: fixing the cart is no use to someone who can't order today. (Checked again
  // when the order is saved, in case two arrive at once.)
  if (recentOrders >= WEBSITE_ORDERS_PER_PHONE) {
    throw phoneLimitReached();
  }

  // The payment method may have been disabled since checkout loaded.
  if (!paymentMethods.includes(data.customer.paymentMethod)) {
    throw new AppError(
      409,
      "That way to pay isn't available any more",
      "PAYMENT_UNAVAILABLE",
      { paymentMethods } satisfies OrderConflictDetails["PAYMENT_UNAVAILABLE"],
    );
  }

  const { items, problems } = priceLines(lines, products, showsDemoProducts);

  if (problems.length > 0) {
    throw cartChanged(problems);
  }

  const subtotal = items.reduce(
    (sum, item) => sum + item.lineTotal,
    0,
  );

  const fee = deliveryFee(subtotal, data.customer.zone, delivery);

  // Never silently charge a delivery fee different from the one shown.
  if (data.deliveryFee !== undefined && data.deliveryFee !== fee) {
    throw new AppError(
      409,
      "The delivery charge has changed",
      "DELIVERY_CHANGED",
      { deliveryFee: fee } satisfies OrderConflictDetails["DELIVERY_CHANGED"],
    );
  }

  const { record, created } = await saveOrder({
    idempotencyKey,
    fingerprint,
    source: "WEBSITE",
    customer: data.customer,
    items,
    subtotal,
    deliveryFee: fee,
    discount: 0,
    placed: {},
  });

  return {
    order: toPlacedOrder(record),
    created,
  };
}

/** The products order lines refer to. */
export function findProducts(lines: OrderLineInput[]) {
  return Product.find({
    _id: { $in: lines.map((line) => line.productId) },
  }).lean<ProductRecord[]>();
}

/** One line of a new order, as saved: what was bought, at today's price. */
type OrderItem = ReturnType<typeof priceLines>["items"][number];

/**
 * Prices order lines from the database and lists every line that can't
 * be ordered as it is: no longer sold, not enough stock, or a price
 * different from the one the buyer was shown. `showsDemoProducts` says
 * which catalogue the shop shows (see shopShowsDemoProducts): products
 * from the other one can't be ordered.
 */
export function priceLines(
  lines: OrderLineInput[],
  products: ProductRecord[],
  showsDemoProducts: boolean,
) {
  const problems: OrderProblem[] = [];

  const items = lines.flatMap((line) => {
    const product = products.find(
      (p) => p._id.toString() === line.productId,
    );

    const variant = product?.variants.find(
      (v) => v._id.toString() === line.variantId,
    );

    // Product or variant is no longer available.
    if (
      !product ||
      !variant ||
      product.availability !== "ACTIVE" ||
      (product.source === "DEMO") !== showsDemoProducts
    ) {
      problems.push({
        variantId: line.variantId,
        name: product?.name ?? "An item",
        reason: "UNAVAILABLE",
      });

      return [];
    }

    const unitPrice = variant.price ?? product.sellingPrice;

    if (variant.stock < line.quantity) {
      problems.push({
        variantId: line.variantId,
        name: product.name,
        reason: "OUT_OF_STOCK",
        available: variant.stock,
      });
    } else if (unitPrice !== line.unitPrice) {
      problems.push({
        variantId: line.variantId,
        name: product.name,
        reason: "PRICE_CHANGED",
        unitPrice,
      });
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
        image: image?.url
          ? { url: image.url, alt: image.alt }
          : undefined,
      },
    ];
  });

  return { items, problems };
}

/** An order ready to save: priced and checked. */
export type NewOrder = {
  idempotencyKey: string;
  fingerprint: string;
  source: OrderSource;
  customer: CheckoutDetails;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  /** The first history entry: the admin who entered the order, and their note. Empty for the customer. */
  placed: { note?: string; by?: { id: string; name: string } };
};

/**
 * Reserves the stock, numbers the order and saves it, in one transaction.
 * When a request with the same idempotency key got there first, returns
 * that order instead (if it's the same order).
 */
export async function saveOrder(
  order: NewOrder,
  outOfStockMessage?: string,
): Promise<{ record: OrderRecord; created: boolean }> {
  const session = await mongoose.startSession();

  try {
    let saved: OrderRecord | undefined;

    await session.withTransaction(async () => {
      // The website's daily limit per mobile number, checked so that two orders sent at once
      // can't both slip under it: both write this number's record, so MongoDB lets one finish
      // first and runs the other again, and the count then includes the first.
      if (order.source === "WEBSITE") {
        await Counter.updateOne(
          { _id: `phone:${order.customer.phone}` },
          { $inc: { seq: 1 } },
          { upsert: true, session },
        );
        if ((await recentWebsiteOrders(order.customer.phone, session)) >= WEBSITE_ORDERS_PER_PHONE) {
          throw phoneLimitReached();
        }
      }

      // Reserve stock atomically for every order line.
      for (const item of order.items) {
        const result = await Product.updateOne(
          {
            _id: item.product,
            availability: "ACTIVE",
            variants: {
              $elemMatch: {
                _id: item.variantId,
                stock: { $gte: item.quantity },
              },
            },
          },
          {
            $inc: {
              "variants.$.stock": -item.quantity,
            },
          },
          { session },
        );

        // Another order may have taken the stock in the meantime.
        if (result.modifiedCount !== 1) {
          throw cartChanged(
            [
              {
                variantId: item.variantId.toString(),
                name: item.name,
                reason: "OUT_OF_STOCK",
              },
            ],
            outOfStockMessage,
          );
        }
      }

      const orderNumber = await nextOrderNumber(session);

      const [created] = await Order.create(
        [
          {
            orderNumber,
            idempotencyKey: order.idempotencyKey,
            idempotencyFingerprint: order.fingerprint,
            source: order.source,
            customer: order.customer,
            paymentMethod: order.customer.paymentMethod,
            items: order.items,
            subtotal: order.subtotal,
            deliveryFee: order.deliveryFee,
            discount: order.discount,
            total: order.subtotal + order.deliveryFee - order.discount,
            statusHistory: [{ status: "PENDING", ...order.placed }],
          },
        ],
        { session },
      );

      saved = created!.toObject() as OrderRecord;
    });

    return {
      record: saved!,
      created: true,
    };
  } catch (error) {
    // Two requests with the same key may race past the initial lookup.
    // The unique index allows only one order to win.
    if (isDuplicateKey(error, "idempotencyKey")) {
      const winner = await Order.findOne({
        idempotencyKey: order.idempotencyKey,
      }).lean<OrderRecord>();

      if (winner) {
        assertSameCheckout(winner, order.fingerprint);

        return {
          record: winner,
          created: false,
        };
      }
    }

    throw error;
  } finally {
    await session.endSession();
  }
}

/** Merge duplicate variant lines into one checkout line. */
export function mergeLines<Line extends OrderLineInput>(items: Line[]): Line[] {
  const merged = new Map<string, Line>();

  for (const item of items) {
    const current = merged.get(item.variantId);

    merged.set(
      item.variantId,
      current
        ? {
            ...current,
            quantity: current.quantity + item.quantity,
          }
        : { ...item },
    );
  }

  return [...merged.values()];
}

/** CS-261130-0001: store prefix, Nepal date and a daily counter. */
async function nextOrderNumber(
  session: ClientSession,
): Promise<string> {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kathmandu",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const part = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  const date = `${part("year")}${part("month")}${part("day")}`;

  const counter = await Counter.findOneAndUpdate(
    { _id: `order:${date}` },
    { $inc: { seq: 1 } },
    {
      upsert: true,
      returnDocument: "after",
      session,
    },
  );

  return `${storeSettings.orderPrefix}-${date}-${String(
    counter.seq,
  ).padStart(4, "0")}`;
}

function isDuplicateKey(error: unknown, field: string): boolean {
  const e = error as {
    code?: number;
    keyPattern?: Record<string, unknown>;
  } | null;

  return (
    e?.code === 11000 &&
    Boolean(e.keyPattern && field in e.keyPattern)
  );
}

/**
 * An order's customer details as checkout takes them today. Orders placed before 7 Dec 2026
 * have the address in parts (province, district, municipality, ward, tole, landmark and
 * delivery instructions) and may say eSewa or Khalti: their zone comes from the district, the
 * parts are joined into one address, and both wallets count as online payment.
 */
export function customerDetails(record: OrderRecord): CheckoutDetails {
  const c = record.customer!;

  return {
    fullName: c.fullName,
    phone: c.phone,
    zone: c.zone ?? zoneOfDistrict(c.district ?? undefined),
    address: c.address ?? legacyAddress(c),
    paymentMethod: toPaymentMethod(record.paymentMethod),
  };
}

/** "Thamel Marg, Kathmandu Metropolitan City-3, Kathmandu, Bagmati Province, near the blue gate. Ring twice" */
function legacyAddress(c: NonNullable<OrderRecord["customer"]>): string {
  // Shoppers often typed "near …" themselves (the field's hint suggested it), so don't double it.
  const landmark = c.landmark && (/^near\b/i.test(c.landmark) ? c.landmark : `near ${c.landmark}`);
  const place = [
    c.tole,
    c.municipality && (c.ward ? `${c.municipality}-${c.ward}` : c.municipality),
    c.district,
    c.province && `${c.province} Province`,
    landmark,
  ]
    .filter(Boolean)
    .join(", ");

  return c.instructions ? `${place}. ${c.instructions}` : place;
}

export function toPlacedOrder(record: OrderRecord): PlacedOrder {
  return {
    orderNumber: record.orderNumber,
    status: record.status,
    placedAt: record.createdAt.toISOString(),
    idempotencyKey: record.idempotencyKey,

    customer: customerDetails(record),

    items: record.items.map((item) => ({
      productId: item.product.toString(),
      variantId: item.variantId.toString(),
      slug: item.slug,
      name: item.name,
      size: item.size,
      colour: item.colour,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      image: item.image?.url
        ? {
            url: item.image.url,
            alt: item.image.alt ?? item.name,
          }
        : undefined,
    })),

    subtotal: record.subtotal,
    deliveryFee: record.deliveryFee,
    discount: record.discount || undefined,
    total: record.total,
  };
}

/**
 * Guest order lookup:
 * Both the order number and the mobile number must match.
 */
export async function lookupOrder({
  orderNumber,
  phone,
}: z.output<typeof orderLookupSchema>): Promise<OrderLookup> {
  const record = await Order.findOne({ orderNumber }).lean<OrderRecord>();

  if (
    !record ||
    phoneDigits(record.customer!.phone) !== phoneDigits(phone)
  ) {
    throw AppError.notFound(
      "We couldn't find an order with that order number and mobile number. Check both and try again.",
    );
  }

  const customer = customerDetails(record);

  const history = record.statusHistory.map((change) => ({
    status: change.status,
    at: (change.at ?? record.createdAt).toISOString(),
  }));

  return {
    orderNumber: record.orderNumber,
    status: record.status,
    placedAt: record.createdAt.toISOString(),

    history: history.length
      ? history
      : [
          {
            status: "PENDING",
            at: record.createdAt.toISOString(),
          },
        ],

    firstName: customer.fullName.trim().split(/\s+/)[0] ?? "",
    deliveryArea: DELIVERY_ZONE_LABELS[customer.zone],
    paymentMethod: customer.paymentMethod,

    items: record.items.map((item) => ({
      name: item.name,
      slug: item.slug,
      colour: item.colour,
      size: item.size,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      image: item.image?.url
        ? {
            url: item.image.url,
            alt: item.image.alt ?? item.name,
          }
        : undefined,
    })),

    subtotal: record.subtotal,
    deliveryFee: record.deliveryFee,
    discount: record.discount || undefined,
    total: record.total,
  };
}
