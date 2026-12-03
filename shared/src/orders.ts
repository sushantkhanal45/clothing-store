import { z } from "zod";
import type { ProductImage } from "./catalog.js";
import { checkoutSchema, type CheckoutDetails, type PaymentMethod } from "./checkout.js";
import { MAX_LINE_QUANTITY } from "./store-settings.js";

/** Order steps: New (stored as PENDING) → Confirmed → Shipped → Delivered, or Cancelled. */
export const ORDER_STATUSES = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Header carrying the checkout's idempotency key (a UUID, the same for retries). */
export const IDEMPOTENCY_HEADER = "Idempotency-Key";

/** One line of a cart or order. Prices in an order are the server's, not the browser's. */
export type OrderLine = {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  size: string;
  colour: string;
  quantity: number;
  unitPrice: number;
  image?: ProductImage;
};

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

/**
 * POST /api/v1/orders body. `unitPrice` and `deliveryFee` are what the shopper saw, so a
 * change made in the admin meanwhile is caught instead of charged without them knowing.
 */
export const createOrderSchema = z.object({
  customer: checkoutSchema,
  /** The delivery charge the checkout showed. Optional for older checkout pages still open. */
  deliveryFee: z.number().int().nonnegative().optional(),
  items: z
    .array(
      z.object({
        productId: objectId,
        variantId: objectId,
        quantity: z.number().int().min(1).max(MAX_LINE_QUANTITY),
        unitPrice: z.number().nonnegative(),
      }),
    )
    .min(1, "Your cart is empty")
    .max(50),
});
export type CreateOrderInput = z.input<typeof createOrderSchema>;

/** A saved order, as returned by the API. */
export type PlacedOrder = {
  orderNumber: string;
  status: OrderStatus;
  placedAt: string;
  idempotencyKey: string;
  customer: CheckoutDetails;
  items: OrderLine[];
  subtotal: number;
  deliveryFee: number;
  total: number;
};

/** Why a cart line couldn't be ordered (sent with a 409 response). */
export type OrderProblem = {
  variantId: string;
  name: string;
  reason: "OUT_OF_STOCK" | "PRICE_CHANGED" | "UNAVAILABLE";
  /** Units still in stock, for OUT_OF_STOCK. */
  available?: number;
  /** Current price, for PRICE_CHANGED. */
  unitPrice?: number;
};

/**
 * Why POST /api/v1/orders answered 409, by error code, with the details sent. The checkout
 * fixes what it can and asks the shopper to check before placing the order again.
 */
export type OrderConflictDetails = {
  /** Some cart lines can't be ordered as they are. */
  CART_CHANGED: { problems: OrderProblem[] };
  /** The delivery charge changed since the checkout loaded (the store changed its fees). */
  DELIVERY_CHANGED: { deliveryFee: number };
  /** The chosen way to pay was turned off since the checkout loaded. */
  PAYMENT_UNAVAILABLE: { paymentMethods: PaymentMethod[] };
};
