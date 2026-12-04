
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
} from "@clothing-store/shared";
import mongoose from "mongoose";
import type { z } from "zod";
import { AppError } from "../../core/errors/app-error.js";
import type { AuthenticatedAdmin } from "../../core/middleware/authenticate-admin.js";
import { Product } from "../products/product.model.js";
import { getStoreSettings } from "../settings/settings.service.js";
import { Order, type OrderRecord } from "./order.model.js";
import {
  findOrderWithKey,
  findProducts,
  mergeLines,
  orderFingerprint,
  priceLines,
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
  return {
    orderNumber: record.orderNumber,
    status: record.status,
    placedAt: record.createdAt.toISOString(),
    customerName: record.customer!.fullName,
    phone: record.customer!.phone,
    district: record.customer!.district,
    itemCount: record.items.reduce(
      (sum, item) => sum + item.quantity,
      0,
    ),
    total: record.total,
    paymentMethod: record.paymentMethod,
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

  const [products, { showDemoProducts }] = await Promise.all([
    findProducts(lines),
    getStoreSettings(),
  ]);

  const { items, problems } = priceLines(lines, products, showDemoProducts);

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

/**
 * Moves an order to its next allowed status.
 *
 * Cancellation restores stock inside the same transaction
 * as the order status update.
 *
 * The conditional status update prevents two admins from
 * cancelling the same order and restoring stock twice.
 *
 * If any product or variant cannot be found during stock
 * restoration, the transaction is rolled back.
 */
export async function changeOrderStatus(
  orderNumber: string,
  { status, note }: z.output<typeof updateOrderStatusSchema>,
  admin: AuthenticatedAdmin,
): Promise<AdminOrder> {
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
    let updated: OrderRecord | null = null;

    await session.withTransaction(async () => {
      // Only update if the order is still in its previously read status.
      updated = await Order.findOneAndUpdate(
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
              note,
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

      // Restore stock only when the order is being cancelled.
      if (status === "CANCELLED") {
        for (const item of current.items) {
          const result = await Product.updateOne(
            {
              _id: item.product,
              variants: {
                $elemMatch: {
                  _id: item.variantId,
                },
              },
            },
            {
              $inc: {
                "variants.$.stock": item.quantity,
              },
            },
            {
              session,
            },
          );

          // Do not commit cancellation if the product or variant
          // no longer exists. The transaction will roll back.
          if (result.matchedCount !== 1) {
            throw AppError.conflict(
              `Unable to restore stock for "${item.name}". The product or variant could not be found. No cancellation changes were saved.`,
            );
          }
        }
      }
    });

    return toAdminOrder(updated!);
  } finally {
    await session.endSession();
  }
}
