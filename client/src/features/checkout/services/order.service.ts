import {
  IDEMPOTENCY_HEADER,
  type CheckoutDetails,
  type OrderConflictDetails,
  type OrderProblem,
  type PaymentMethod,
  type PlacedOrder,
} from "@clothing-store/shared";
import { STORAGE_KEYS } from "@/constants/app";
import type { CartItem } from "@/features/cart/models/cart.model";

/** A store setting that changed while the shopper was checking out (Settings › Delivery & payment). */
export type CheckoutChange = { code: "DELIVERY_CHANGED"; deliveryFee: number } | { code: "PAYMENT_UNAVAILABLE"; paymentMethods: PaymentMethod[] };

/** Why placing an order failed, in a form the checkout page can act on. */
export class PlaceOrderError extends Error {
  constructor(
    message: string,
    /** Cart lines the server couldn't accept (out of stock, re-priced, no longer sold). */
    public readonly problems: OrderProblem[] = [],
    /** The delivery charge or ways to pay changed since the checkout loaded. */
    public readonly change?: CheckoutChange,
  ) {
    super(message);
    this.name = "PlaceOrderError";
  }
}

type ErrorBody = { error?: { code?: string; message?: string; details?: Partial<OrderConflictDetails[keyof OrderConflictDetails]> } };

/**
 * Places the order with the API (POST /api/v1/orders, forwarded to Express by next.config.ts).
 * The server re-validates the details, checks prices, stock, the delivery charge and the way
 * to pay, reserves stock and numbers the order. Retrying with the same idempotency key returns
 * the same order, so a double click or a retry after a dropped connection can't create two.
 * `deliveryFee` is the charge the shopper was shown, so a change can't slip through unseen.
 */
export async function placeOrder(idempotencyKey: string, customer: CheckoutDetails, items: CartItem[], deliveryFee: number | null): Promise<PlacedOrder> {
  let response: Response;
  try {
    response = await fetch("/api/v1/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", [IDEMPOTENCY_HEADER]: idempotencyKey },
      body: JSON.stringify({
        customer,
        items: items.map(({ productId, variantId, quantity, unitPrice }) => ({ productId, variantId, quantity, unitPrice })),
        ...(deliveryFee === null ? {} : { deliveryFee }),
      }),
    });
  } catch {
    throw new PlaceOrderError("We couldn't reach the shop. Check your connection and try again; you won't be charged twice.");
  }

  const body = (await response.json().catch(() => null)) as ({ order?: PlacedOrder } & ErrorBody) | null;

  if (response.ok && body?.order) {
    sessionStorage.setItem(STORAGE_KEYS.lastOrder, JSON.stringify(body.order));
    return body.order;
  }
  const code = body?.error?.code;
  const details = body?.error?.details;
  if (code === "CART_CHANGED") {
    const problems = details && "problems" in details ? details.problems : undefined;
    throw new PlaceOrderError("Some items in your cart have changed. Please review them and place your order again.", problems);
  }
  if (code === "DELIVERY_CHANGED" && details && "deliveryFee" in details && typeof details.deliveryFee === "number") {
    throw new PlaceOrderError("The delivery charge has changed. Please check your total and place your order again.", [], {
      code,
      deliveryFee: details.deliveryFee,
    });
  }
  if (code === "PAYMENT_UNAVAILABLE" && details && "paymentMethods" in details && Array.isArray(details.paymentMethods)) {
    throw new PlaceOrderError("That way to pay isn't available any more. Please choose another and place your order again.", [], {
      code,
      paymentMethods: details.paymentMethods,
    });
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
