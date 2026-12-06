import { z } from "zod";
import { checkoutSchema } from "./checkout.js";
import { MAX_DELIVERY_FEE, type DeliveryZone } from "./delivery.js";
import { ORDER_STATUSES, type OrderSource, type OrderStatus, type PlacedOrder } from "./orders.js";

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

/* ---------- Orders the admin enters (Orders › Create order) ---------- */

export const ORDER_SOURCE_LABELS: Record<OrderSource, string> = {
  WEBSITE: "Website",
  WHATSAPP: "WhatsApp",
  PHONE: "Phone call",
  SOCIAL: "Social media",
  WALK_IN: "Walk-in",
};

/** Where an order the admin enters can come from. Orders from the website place themselves. */
export const ADMIN_ORDER_SOURCES = ["WHATSAPP", "PHONE", "SOCIAL", "WALK_IN"] as const satisfies readonly OrderSource[];
export type AdminOrderSource = (typeof ADMIN_ORDER_SOURCES)[number];

/** Most of one size/colour in an order the admin enters: a typo guard (stock is checked as well). */
export const MAX_ADMIN_LINE_QUANTITY = 100;

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

const wholeRupees = (required: string, max: number) =>
  z
    .number({ error: required })
    .int("Use whole rupees, without paisa")
    .min(0, "The amount can't be below 0")
    .max(max, `Keep this at Rs. ${max.toLocaleString("en-IN")} or less`);

/**
 * POST /api/v1/admin/orders body: an order taken on WhatsApp, by phone, on social media or in
 * the shop. The customer details follow the checkout's rules, with any of the shop's ways to pay
 * (also one the checkout doesn't offer at the moment). `unitPrice` is the price the form showed,
 * so a price changed meanwhile is caught. The admin sets the delivery charge (the form fills in
 * the store's usual one) and may give a discount, up to the order's total.
 */
export const createAdminOrderSchema = z.object({
  source: z.enum(ADMIN_ORDER_SOURCES, { error: "Choose where the order came from" }),
  customer: checkoutSchema,
  items: z
    .array(
      z.object({
        productId: objectId,
        variantId: objectId,
        quantity: z
          .number({ error: "Enter how many" })
          .int("Whole numbers only")
          .min(1, "At least 1")
          .max(MAX_ADMIN_LINE_QUANTITY, `Up to ${MAX_ADMIN_LINE_QUANTITY} at a time`),
        unitPrice: z.number().int().nonnegative(),
      }),
    )
    .min(1, "Add at least one product")
    .max(50, "Up to 50 products in one order"),
  deliveryFee: wholeRupees("Enter the delivery charge, or 0", MAX_DELIVERY_FEE),
  discount: wholeRupees("Enter the discount, or 0", 10_000_000).default(0),
  /** Kept with the order, for the shop only (shown in its history). */
  note: z
    .string()
    .trim()
    .max(300, "Keep the note under 300 characters")
    .optional()
    .transform((value) => value || undefined),
});
export type CreateAdminOrderInput = z.input<typeof createAdminOrderSchema>;

/** One row of the admin order list. */
export type AdminOrderSummary = {
  orderNumber: string;
  status: OrderStatus;
  placedAt: string;
  customerName: string;
  phone: string;
  zone: DeliveryZone;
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
export type AdminOrder = PlacedOrder & { source: OrderSource; statusHistory: OrderStatusChange[]; updatedAt: string };

/**
 * A line of a cancelled order whose stock couldn't be put back: its product, or that size and
 * colour, was removed after the order was placed.
 */
export type StockNotReturned = { name: string; size: string; colour: string; quantity: number };

/**
 * PATCH /admin/orders/:orderNumber/status. `stockNotReturned` lists the lines a cancel couldn't put
 * back in stock; it's empty when everything went back, and for every other change.
 */
export type OrderStatusChangeResult = { order: AdminOrder; stockNotReturned: StockNotReturned[] };
