import type { PlacedOrder } from "@clothing-store/shared";
import { STORAGE_KEYS } from "@/constants/app";

// The last order placed in this browser tab, for the confirmation and track-order pages. Kept
// apart from order.service.ts so those pages don't load the checkout's form rules (zod) with it.

export function saveLastOrder(order: PlacedOrder) {
  sessionStorage.setItem(STORAGE_KEYS.lastOrder, JSON.stringify(order));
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
