import { z } from "zod";
import type { ProductImage } from "./catalog.js";
import { checkoutSchema, type CheckoutDetails } from "./checkout.js";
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

/** POST /api/v1/orders body. `unitPrice` is what the shopper saw, so price changes can be caught. */
export const createOrderSchema = z.object({
  customer: checkoutSchema,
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
