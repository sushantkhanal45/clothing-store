import { z } from "zod";
import { ORDER_STATUSES, type OrderStatus, type PlacedOrder } from "./orders.js";

/** What the admin panel shows. A new order is stored as PENDING and shown as "New". */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "New",
  CONFIRMED: "Confirmed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

/**
 * Where an order may go next: New → Confirmed → Shipped → Delivered.
 * - Forward only, but steps can be skipped (e.g. a walk-in order straight to Delivered).
 * - Can be cancelled until it's delivered (e.g. refused at the door); cancelling puts
 *   the items back in stock.
 * - Delivered and Cancelled are final.
 */
export const ORDER_STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "DELIVERED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

/** The usual next step for an order (the main button in the admin), or null when it's final. */
export function nextOrderStatus(status: OrderStatus): OrderStatus | null {
  return ORDER_STATUS_FLOW[status].find((next) => next !== "CANCELLED") ?? null;
}

export function canChangeStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_STATUS_FLOW[from].includes(to);
}

export const ADMIN_ORDERS_PAGE_SIZE = 20;

/** GET /api/v1/admin/orders query. `q` matches order number, customer name or phone digits. */
export const listOrdersQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  q: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type ListOrdersQuery = z.input<typeof listOrdersQuerySchema>;

/** PATCH /api/v1/admin/orders/:orderNumber/status body. */
export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z
    .string()
    .trim()
    .max(300, "Keep the note under 300 characters")
    .optional()
    .transform((value) => value || undefined),
});
export type UpdateOrderStatusInput = z.input<typeof updateOrderStatusSchema>;

/** One row of the admin order list. */
export type AdminOrderSummary = {
  orderNumber: string;
  status: OrderStatus;
  placedAt: string;
  customerName: string;
  phone: string;
  district: string;
  itemCount: number;
  total: number;
  paymentMethod: string;
};

export type AdminOrderList = {
  orders: AdminOrderSummary[];
  page: number;
  pageSize: number;
  /** Orders matching the current filters, for paging. */
  total: number;
  /** Orders per status (and ALL) for the tabs: respects the search, ignores the status filter. */
  counts: Record<OrderStatus | "ALL", number>;
};

/** One entry in an order's history. `by` is the admin's name (absent when the customer placed it). */
export type OrderStatusChange = { status: OrderStatus; at: string; note?: string; by?: string };

/** Full order for the admin detail page. */
export type AdminOrder = PlacedOrder & { statusHistory: OrderStatusChange[]; updatedAt: string };
