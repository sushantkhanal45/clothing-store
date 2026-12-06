import { z } from "zod";
import type { ProductImage } from "./catalog.js";
import { checkoutSchema, type CheckoutDetails } from "./checkout.js";
import type { PaymentMethod } from "./payment-methods.js";
import { NEPAL_MOBILE_PATTERN } from "./nepal.js";
import { MAX_LINE_QUANTITY } from "./store-settings.js";

/** Order steps: New (stored as PENDING) → Confirmed → Shipped → Delivered, or Cancelled. */
export const ORDER_STATUSES = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Where an order came from: the online shop, or one the admin entered (Orders › Create order). */
export const ORDER_SOURCES = ["WEBSITE", "WHATSAPP", "PHONE", "SOCIAL", "WALK_IN"] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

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
  /** Money off, given by the shop on an order it entered itself. Left out when there's none. */
  discount?: number;
  /** subtotal + deliveryFee - discount */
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

/* ---------- Order lookup (shoppers have no accounts) ---------- */

/** "CS-261203-0001": the store's prefix, the date in Nepal (YYMMDD) and the day's counter. */
export const ORDER_NUMBER_PATTERN = /^[A-Z0-9]+-\d{6}-\d{4,}$/;

/** The last 10 digits of a Nepali mobile number, so "+977 981-2345678" and "9812345678" match. */
export const phoneDigits = (phone: string) => phone.replace(/\D/g, "").slice(-10);

/**
 * POST /api/v1/orders/lookup body: a shopper checks an order with its number and the mobile
 * number it was placed with. Spaces and a leading # are ignored; letters can be any case.
 */
export const orderLookupSchema = z.object({
  orderNumber: z
    .string()
    .transform((value) => value.replace(/[\s#]/g, "").toUpperCase())
    .pipe(z.string().regex(ORDER_NUMBER_PATTERN, "Enter the order number, like CS-261203-0001")),
  phone: z
    .string()
    .transform((value) => value.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(NEPAL_MOBILE_PATTERN, "Enter the mobile number you ordered with, e.g. 98XXXXXXXX")),
});
export type OrderLookupInput = z.input<typeof orderLookupSchema>;

/**
 * What a shopper sees when they look up an order: enough to follow it, but not their address,
 * full name or phone, since anyone who knows both numbers can see it. The shop's notes on
 * status changes are its own and aren't included.
 */
export type OrderLookup = {
  orderNumber: string;
  status: OrderStatus;
  placedAt: string;
  /** Each status the order reached and when, oldest first. Steps the shop skipped aren't listed. */
  history: { status: OrderStatus; at: string }[];
  firstName: string;
  /** Municipality and district only, e.g. "Lalitpur Metropolitan City, Lalitpur". */
  deliveryArea: string;
  paymentMethod: PaymentMethod;
  items: { name: string; slug: string; colour: string; size: string; quantity: number; unitPrice: number; image?: ProductImage }[];
  subtotal: number;
  deliveryFee: number;
  /** Money off the shop gave, if any. */
  discount?: number;
  total: number;
};
