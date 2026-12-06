
import {
  ADMIN_ORDERS_PAGE_SIZE,
  canChangeStatus,
  createAdminOrderSchema,
  listOrdersQuerySchema,
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  updateOrderStatusSchema,
  type AdminOrder,
  type AdminOrderList,
  type AdminOrderSummary,
  type OrderConflictDetails,
  type OrderStatus,
  type OrderStatusChangeResult,
  type StockNotReturned,
} from "@clothing-store/shared";
import mongoose from "mongoose";
import type { z } from "zod";
import { AppError } from "../../core/errors/app-error.js";
import type { AuthenticatedAdmin } from "../../core/middleware/authenticate-admin.js";
import { Product } from "../products/product.model.js";
import { shopShowsDemoProducts } from "../settings/settings.service.js";
import { Order, type OrderRecord } from "./order.model.js";
import {
  findOrderWithKey,
  findProducts,
  mergeLines,
  orderFingerprint,
  priceLines,
  customerDetails,
  saveOrder,
  toPlacedOrder,
} from "./order.service.js";

export type CreateAdminOrderData = z.output<typeof createAdminOrderSchema>;

const escapeRegex = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Search by order number, customer name or phone digits. */
function searchFilter(q: string | undefined): Record<string, unknown> {
  if (!q) return {};

  const text = new RegExp(escapeRegex(q), "i");
  const digits = q.replace(/\D/g, "");

  return {
    $or: [
      { orderNumber: text },
      { "customer.fullName": text },
      ...(digits.length >= 3
        ? [{ "customer.phone": new RegExp(escapeRegex(digits)) }]
        : []),
    ],
  };
}

/** One row of the order list (also the dashboard's recent orders). */
export function toOrderSummary(
  record: OrderRecord,
): AdminOrderSummary {
  const customer = customerDetails(record);

  return {
    orderNumber: record.orderNumber,
    status: record.status,
    placedAt: record.createdAt.toISOString(),
    customerName: customer.fullName,
    phone: customer.phone,
    zone: customer.zone,
    itemCount: record.items.reduce(
      (sum, item) => sum + item.quantity,
      0,
    ),
    total: record.total,
    paymentMethod: customer.paymentMethod,
  };
}

/** Newest first, 20 per page, with counts per status for the tabs. */
export async function listOrders(
  query: z.output<typeof listOrdersQuerySchema>,
): Promise<AdminOrderList> {
  const search = searchFilter(query.q);
  const filter = query.status
    ? { ...search, status: query.status }
    : search;

  const [records, total, grouped] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * ADMIN_ORDERS_PAGE_SIZE)
      .limit(ADMIN_ORDERS_PAGE_SIZE)
      .lean<OrderRecord[]>(),

    Order.countDocuments(filter),

    Order.aggregate<{ _id: OrderStatus; count: number }>([
      { $match: search },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const counts = Object.fromEntries([
    ...ORDER_STATUSES.map((status) => [status, 0]),
    ["ALL", 0],
  ]) as AdminOrderList["counts"];

  for (const { _id, count } of grouped) {
    counts[_id] = count;
    counts.ALL += count;
  }

  return {
    orders: records.map(toOrderSummary),
    page: query.page,
    pageSize: ADMIN_ORDERS_PAGE_SIZE,
    total,
    counts,
  };
}

function toAdminOrder(
  record: OrderRecord & { updatedAt?: Date },
): AdminOrder {
  return {
    ...toPlacedOrder(record),
    source: record.source ?? "WEBSITE",
    updatedAt: (record.updatedAt ?? record.createdAt).toISOString(),
    statusHistory: record.statusHistory.map((change) => ({
      status: change.status,
      at: change.at.toISOString(),
      note: change.note ?? undefined,
      by: change.by?.name ?? undefined,
    })),
  };
}

const PRODUCTS_CHANGED = "Some products have changed since you added them";

/**
 * Saves an order the admin took on WhatsApp, by phone, on social media or in
 * the shop, with the same checks as the checkout: each line must be on sale,
 * in stock and at the price the form showed, and the stock is reserved in the
 * same transaction that numbers and saves the order. The admin sets the
 * delivery charge and any discount, and is recorded as who placed it.
 * Repeating the request with the same idempotency key returns the same order.
 */
export async function createAdminOrder(
  idempotencyKey: string,
  data: CreateAdminOrderData,
  admin: AuthenticatedAdmin,
): Promise<{ order: AdminOrder; created: boolean }> {
  const fingerprint = orderFingerprint({
    ...data,
    note: data.note ?? null,
  });

  const existing = await findOrderWithKey(idempotencyKey, fingerprint);

  if (existing) {
    return {
      order: toAdminOrder(existing),
      created: false,
    };
  }

  const lines = mergeLines(data.items);

  // Orders take only the catalogue the shop shows, the same as the shop's checkout.
  const [products, showsDemoProducts] = await Promise.all([
    findProducts(lines),
    shopShowsDemoProducts(),
  ]);

  const { items, problems } = priceLines(lines, products, showsDemoProducts);

  if (problems.length > 0) {
    throw new AppError(
      409,
      PRODUCTS_CHANGED,
      "CART_CHANGED",
      { problems } satisfies OrderConflictDetails["CART_CHANGED"],
    );
  }

  const subtotal = items.reduce(
    (sum, item) => sum + item.lineTotal,
    0,
  );

  // Same shape as a validation error, so the form shows it at the discount.
  if (data.discount > subtotal + data.deliveryFee) {
    throw new AppError(400, "Invalid request", "VALIDATION_ERROR", [
      {
        path: ["discount"],
        message: `The discount can't be more than the order's total, Rs. ${(subtotal + data.deliveryFee).toLocaleString("en-IN")}`,
      },
    ]);
  }

  const { record, created } = await saveOrder(
    {
      idempotencyKey,
      fingerprint,
      source: data.source,
      customer: data.customer,
      items,
      subtotal,
      deliveryFee: data.deliveryFee,
      discount: data.discount,
      placed: {
        note: data.note,
        by: {
          id: admin.id,
          name: admin.name,
        },
      },
    },
    PRODUCTS_CHANGED,
  );

  return {
    order: toAdminOrder(record),
    created,
  };
}

export async function getOrder(
  orderNumber: string,
): Promise<AdminOrder> {
  const record = await Order.findOne({
    orderNumber,
  }).lean<OrderRecord>();

  if (!record) {
    throw AppError.notFound("Order not found");
  }

  return toAdminOrder(record);
}

/** "Linen Shirt (M, Navy) × 2" */
const describeLine = (line: StockNotReturned) => `${line.name} (${line.size}, ${line.colour}) × ${line.quantity}`;

/**
 * The history note for a change: the admin's own note and, for a cancel, the lines that couldn't
 * go back into stock, on a line of its own. Shoppers never see these notes.
 */
function historyNote(note: string | undefined, notReturned: StockNotReturned[]): string | undefined {
  if (notReturned.length === 0) return note;
  const stock = `Not put back in stock, as the product or that size and colour was removed: ${notReturned.map(describeLine).join("; ")}.`;
  return note ? `${note}\n${stock}` : stock;
}

/**
 * Puts a cancelled order's items back in stock. A line whose product, or size and colour, was
 * removed since the order was placed has nowhere to go back to: it's skipped and returned, so the
 * order can still be cancelled and its history can say so.
 */
async function returnStock(items: OrderRecord["items"], session: mongoose.ClientSession): Promise<StockNotReturned[]> {
  const notReturned: StockNotReturned[] = [];
  for (const item of items) {
    const result = await Product.updateOne(
      { _id: item.product, variants: { $elemMatch: { _id: item.variantId } } },
      { $inc: { "variants.$.stock": item.quantity } },
      { session },
    );
    if (result.matchedCount !== 1) notReturned.push({ name: item.name, size: item.size, colour: item.colour, quantity: item.quantity });
  }
  return notReturned;
}

/**
 * Moves an order to its next allowed status.
 *
 * Cancelling puts the items back in stock in the same transaction as the status change, so if the
 * change fails, no stock moves. Items whose product or size was removed can't go back: the order is
 * still cancelled, and its history and the answer (`stockNotReturned`) say which.
 *
 * The change only applies if the order is still in the status read here, so two admins cancelling
 * at once can't put the stock back twice.
 */
export async function changeOrderStatus(
  orderNumber: string,
  { status, note }: z.output<typeof updateOrderStatusSchema>,
  admin: AuthenticatedAdmin,
): Promise<OrderStatusChangeResult> {
  const current = await Order.findOne({
    orderNumber,
  }).lean<OrderRecord>();

  if (!current) {
    throw AppError.notFound("Order not found");
  }

  if (!canChangeStatus(current.status, status)) {
    throw AppError.conflict(
      `A ${ORDER_STATUS_LABELS[current.status].toLowerCase()} order can't be marked ${ORDER_STATUS_LABELS[status].toLowerCase()}`,
    );
  }

  const session = await mongoose.startSession();

  try {
    let result: OrderStatusChangeResult | null = null;

    await session.withTransaction(async () => {
      // Stock first, so the history entry can say what couldn't go back. If the status change below
      // doesn't apply, the transaction undoes these too.
      const stockNotReturned = status === "CANCELLED" ? await returnStock(current.items, session) : [];

      // Only update if the order is still in its previously read status.
      const updated = await Order.findOneAndUpdate(
        {
          _id: current._id,
          status: current.status,
        },
        {
          $set: {
            status,
          },
          $push: {
            statusHistory: {
              status,
              note: historyNote(note, stockNotReturned),
              by: {
                id: admin.id,
                name: admin.name,
              },
            },
          },
        },
        {
          returnDocument: "after",
          session,
        },
      ).lean<OrderRecord>();

      if (!updated) {
        throw AppError.conflict(
          "This order was just changed by someone else. Refresh and try again.",
        );
      }

      result = { order: toAdminOrder(updated), stockNotReturned };
    });

    return result!;
  } finally {
    await session.endSession();
  }
}
