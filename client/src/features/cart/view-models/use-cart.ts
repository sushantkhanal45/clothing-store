"use client";

import { useHydrated } from "@/lib/use-hydrated";
import { useCartStore } from "../store/cart.store";
import { useWishlistStore } from "../store/wishlist.store";

const EMPTY: never[] = [];

/** Cart ViewModel. Views never touch the store directly. */
export function useCart() {
  const hydrated = useHydrated();
  const items = useCartStore((state) => state.items);
  const lastAddedAt = useCartStore((state) => state.lastAddedAt);
  const addItem = useCartStore((state) => state.addItem);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const setUnitPrice = useCartStore((state) => state.setUnitPrice);
  const clear = useCartStore((state) => state.clear);

  // Persisted state only exists in the browser; show empty until hydrated to avoid mismatches.
  const visibleItems = hydrated ? items : EMPTY;
  return {
    items: visibleItems,
    count: visibleItems.reduce((sum, line) => sum + line.quantity, 0),
    subtotal: visibleItems.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
    lastAddedAt,
    addItem,
    setQuantity,
    removeItem,
    setUnitPrice,
    clear,
  };
}

/** Wishlist ViewModel. */
export function useWishlist() {
  const hydrated = useHydrated();
  const ids = useWishlistStore((state) => state.ids);
  const toggle = useWishlistStore((state) => state.toggle);
  const visibleIds: string[] = hydrated ? ids : EMPTY;
  return {
    ids: visibleIds,
    count: visibleIds.length,
    has: (productId: string) => visibleIds.includes(productId),
    toggle,
  };
}
