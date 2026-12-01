import { IDEMPOTENCY_HEADER, type CheckoutDetails, type OrderProblem, type PlacedOrder } from "@clothing-store/shared";
import { STORAGE_KEYS } from "@/constants/app";
import type { CartItem } from "@/features/cart/models/cart.model";

/** Why placing an order failed, in a form the checkout page can act on. */
export class PlaceOrderError extends Error {
  constructor(
    message: string,
    /** Cart lines the server couldn't accept (out of stock, re-priced, no longer sold). */
    public readonly problems: OrderProblem[] = [],
  ) {
    super(message);
    this.name = "PlaceOrderError";
  }
}

/**
 * Places the order with the API (POST /api/v1/orders, forwarded to Express by next.config.ts).
 * The server re-validates the details, checks prices and stock, reserves stock and
 * numbers the order. Retrying with the same idempotency key returns the same order,
 * so a double click or a retry after a dropped connection can't create two.
 */
export async function placeOrder(idempotencyKey: string, customer: CheckoutDetails, items: CartItem[]): Promise<PlacedOrder> {
  let response: Response;
  try {
    response = await fetch("/api/v1/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", [IDEMPOTENCY_HEADER]: idempotencyKey },
      body: JSON.stringify({
        customer,
        items: items.map(({ productId, variantId, quantity, unitPrice }) => ({ productId, variantId, quantity, unitPrice })),
      }),
    });
  } catch {
    throw new PlaceOrderError("We couldn't reach the shop. Check your connection and try again; you won't be charged twice.");
  }

  const body = (await response.json().catch(() => null)) as
    | { order?: PlacedOrder; error?: { code?: string; message?: string; details?: { problems?: OrderProblem[] } } }
    | null;

  if (response.ok && body?.order) {
    sessionStorage.setItem(STORAGE_KEYS.lastOrder, JSON.stringify(body.order));
    return body.order;
  }
  if (body?.error?.code === "CART_CHANGED") {
    throw new PlaceOrderError("Some items in your cart have changed. Please review them and place your order again.", body.error.details?.problems);
  }
  if (response.status === 429) throw new PlaceOrderError(body?.error?.message ?? "Too many attempts. Please wait a few minutes.");
  throw new PlaceOrderError("Something went wrong placing your order. Please try again, or order on WhatsApp.");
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
