import type { CartItem } from "@/features/cart/models/cart.model";
import type { CheckoutDetails } from "./checkout.schema";

/** An order as sent to the backend. */
export type OrderRequest = {
  /** Same key for retries of the same checkout, so a double-click can't create two orders. */
  idempotencyKey: string;
  customer: CheckoutDetails;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
};

/** A saved order, shown on the confirmation page. */
export type PlacedOrder = OrderRequest & {
  orderNumber: string;
  placedAt: string;
};
