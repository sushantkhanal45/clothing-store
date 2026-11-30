import { STORAGE_KEYS } from "@/constants/app";
import type { OrderRequest, PlacedOrder } from "../models/order.model";

/**
 * Places an order.
 *
 * FRONTEND-ONLY STAND-IN: the backend isn't built yet, so this simulates the API and
 * keeps the order in session storage for the confirmation page. When the orders API
 * exists, replace the body with:
 *
 *   POST /api/v1/orders  (header: Idempotency-Key: request.idempotencyKey)
 *
 * The server will re-validate the form, recalculate prices and delivery, reserve stock
 * in a transaction and generate the order number. Callers don't need to change.
 */
export async function placeOrder(request: OrderRequest, orderPrefix: string): Promise<PlacedOrder> {
  // Idempotency: the same checkout submitted twice returns the first order.
  const existing = getLastOrder();
  if (existing?.idempotencyKey === request.idempotencyKey) return existing;

  await new Promise((resolve) => setTimeout(resolve, 700)); // Simulated network latency.

  const now = new Date();
  const date = now.toISOString().slice(2, 10).replace(/-/g, "");
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  const order: PlacedOrder = { ...request, orderNumber: `${orderPrefix}-${date}-${suffix}`, placedAt: now.toISOString() };

  sessionStorage.setItem(STORAGE_KEYS.lastOrder, JSON.stringify(order));
  return order;
}

/** The most recent order placed in this browser tab, if any. */
export function getLastOrder(): PlacedOrder | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.lastOrder);
    return raw ? (JSON.parse(raw) as PlacedOrder) : null;
  } catch {
    return null;
  }
}
