import type { OrderLine } from "@clothing-store/shared";

/**
 * A cart line. Prices are snapshotted when added; the server re-checks every price
 * and reports any change before the order is created.
 */
export type CartItem = OrderLine;
