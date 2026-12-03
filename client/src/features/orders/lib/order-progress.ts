import type { OrderLookup, OrderStatus } from "@clothing-store/shared";

/** What each status means to a shopper. The owner sets the status by hand after calling them. */
export const ORDER_STATUS_FOR_SHOPPER: Record<OrderStatus, { label: string; message: string }> = {
  PENDING: { label: "Order received", message: "We'll call or WhatsApp you soon to confirm it." },
  CONFIRMED: { label: "Confirmed", message: "Your order is confirmed and we're getting it ready." },
  SHIPPED: { label: "On its way", message: "Your order has been sent and is on its way to you." },
  DELIVERED: { label: "Delivered", message: "Your order has been delivered. Thank you for shopping with us!" },
  CANCELLED: { label: "Cancelled", message: "This order was cancelled. If you weren't expecting that, please get in touch." },
};

export type ProgressStep = { status: OrderStatus; label: string; state: "done" | "current" | "upcoming" | "cancelled"; at?: string };

const FLOW: OrderStatus[] = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"];

/**
 * The steps to draw: Received → Confirmed → On its way → Delivered, each done, current or still
 * to come, with the time it happened. A step the shop skipped (an order marked Delivered
 * straight away) shows as done without a time. A cancelled order shows the steps it reached,
 * then Cancelled.
 */
export function orderProgress(order: Pick<OrderLookup, "status" | "history">): ProgressStep[] {
  const reachedAt = new Map<OrderStatus, string>();
  for (const change of order.history) if (!reachedAt.has(change.status)) reachedAt.set(change.status, change.at);
  const step = (status: OrderStatus, state: ProgressStep["state"]): ProgressStep => ({ status, label: ORDER_STATUS_FOR_SHOPPER[status].label, state, at: reachedAt.get(status) });

  if (order.status === "CANCELLED") {
    const reached = FLOW.filter((status) => reachedAt.has(status));
    return [...(reached.length ? reached : ["PENDING" as const]).map((status) => step(status, "done")), step("CANCELLED", "cancelled")];
  }
  const current = FLOW.indexOf(order.status);
  return FLOW.map((status, i) => step(status, i < current ? "done" : i === current ? (status === "DELIVERED" ? "done" : "current") : "upcoming"));
}
