import {
  ADMIN_CUSTOMERS_PAGE_SIZE,
  KATHMANDU_VALLEY_DISTRICTS,
  listCustomersQuerySchema,
  type AdminCustomer,
  type AdminCustomerList,
  type CustomerSort,
} from "@clothing-store/shared";
import type { z } from "zod";
import { Order } from "../orders/order.model.js";

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CANCELLED = { $eq: ["$status", "CANCELLED"] };

/** An order's delivery zone. Orders placed before 7 Dec 2026 have a district instead (see customerDetails). */
const ZONE = {
  $ifNull: [
    "$customer.zone",
    { $cond: [{ $in: ["$customer.district", [...KATHMANDU_VALLEY_DISTRICTS]] }, "INSIDE_VALLEY", "OUTSIDE_VALLEY"] },
  ],
};

const SORTS: Record<CustomerSort, Record<string, 1 | -1>> = {
  recent: { lastOrderAt: -1, _id: 1 },
  spent: { spent: -1, lastOrderAt: -1, _id: 1 },
  orders: { orders: -1, spent: -1, _id: 1 },
};

/** Any name they ordered under, or 3+ phone digits. */
function searchFilter(q: string | undefined): Record<string, unknown> {
  if (!q) return {};
  const digits = q.replace(/\D/g, "");
  return {
    $or: [{ names: new RegExp(escapeRegex(q), "i") }, ...(digits.length >= 3 ? [{ _id: new RegExp(escapeRegex(digits)) }] : [])],
  };
}

type Row = Omit<AdminCustomer, "phone" | "firstOrderAt" | "lastOrderAt"> & { _id: string; firstOrderAt: Date; lastOrderAt: Date };

/**
 * Customers worked out from the orders: one per phone number (checkout has no accounts).
 * Name and delivery zone come from their latest order; spending leaves out cancelled orders.
 * Fine for a single shop's order count; it reads every order on each request.
 */
export async function listCustomers(query: z.output<typeof listCustomersQuerySchema>): Promise<AdminCustomerList> {
  const search = searchFilter(query.q);
  const [result] = await Order.aggregate<{ rows: Row[]; total: { n: number }[]; summary: AdminCustomerList["summary"][] }>([
    // Oldest first, so $last is the customer's latest order.
    { $sort: { createdAt: 1, _id: 1 } },
    {
      $group: {
        _id: "$customer.phone",
        name: { $last: "$customer.fullName" },
        names: { $addToSet: "$customer.fullName" },
        zone: { $last: ZONE },
        orders: { $sum: { $cond: [CANCELLED, 0, 1] } },
        cancelled: { $sum: { $cond: [CANCELLED, 1, 0] } },
        spent: { $sum: { $cond: [CANCELLED, 0, "$total"] } },
        firstOrderAt: { $first: "$createdAt" },
        lastOrderAt: { $last: "$createdAt" },
        lastOrderNumber: { $last: "$orderNumber" },
      },
    },
    {
      $facet: {
        rows: [
          { $match: search },
          { $sort: SORTS[query.sort] },
          { $skip: (query.page - 1) * ADMIN_CUSTOMERS_PAGE_SIZE },
          { $limit: ADMIN_CUSTOMERS_PAGE_SIZE },
          { $project: { names: 0 } },
        ],
        total: [{ $match: search }, { $count: "n" }],
        summary: [{ $group: { _id: null, customers: { $sum: 1 }, returning: { $sum: { $cond: [{ $gte: ["$orders", 2] }, 1, 0] } } } }, { $project: { _id: 0 } }],
      },
    },
  ]);

  return {
    customers: (result?.rows ?? []).map(({ _id, firstOrderAt, lastOrderAt, ...row }) => ({
      phone: _id,
      name: row.name,
      zone: row.zone,
      orders: row.orders,
      cancelled: row.cancelled,
      spent: row.spent,
      firstOrderAt: firstOrderAt.toISOString(),
      lastOrderAt: lastOrderAt.toISOString(),
      lastOrderNumber: row.lastOrderNumber,
    })),
    page: query.page,
    pageSize: ADMIN_CUSTOMERS_PAGE_SIZE,
    total: result?.total[0]?.n ?? 0,
    summary: result?.summary[0] ?? { customers: 0, returning: 0 },
  };
}
