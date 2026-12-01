import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { CART_MAX_QUANTITY as MAX_QUANTITY, STORAGE_KEYS } from "@/constants/app";
import type { CartItem } from "../models/cart.model";

type CartState = {
  items: CartItem[];
  /** Timestamp of the last add, used to trigger the header bump animation. */
  lastAddedAt: number;
  addItem: (item: CartItem) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  /** Updates a line to the price the server reports (prices can change while items sit in the cart). */
  setUnitPrice: (variantId: string, unitPrice: number) => void;
  clear: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      lastAddedAt: 0,
      addItem: (item) =>
        set((state) => {
          const existing = state.items.find((line) => line.variantId === item.variantId);
          const items = existing
            ? state.items.map((line) =>
                line.variantId === item.variantId
                  ? { ...line, quantity: Math.min(line.quantity + item.quantity, MAX_QUANTITY) }
                  : line,
              )
            : [...state.items, { ...item, quantity: Math.min(item.quantity, MAX_QUANTITY) }];
          return { items, lastAddedAt: Date.now() };
        }),
      setQuantity: (variantId, quantity) =>
        set((state) => ({
          items: state.items
            .map((line) => (line.variantId === variantId ? { ...line, quantity: Math.min(quantity, MAX_QUANTITY) } : line))
            .filter((line) => line.quantity > 0),
        })),
      removeItem: (variantId) => set((state) => ({ items: state.items.filter((line) => line.variantId !== variantId) })),
      setUnitPrice: (variantId, unitPrice) =>
        set((state) => ({ items: state.items.map((line) => (line.variantId === variantId ? { ...line, unitPrice } : line)) })),
      clear: () => set({ items: [] }),
    }),
    {
      name: STORAGE_KEYS.cart,
      // v2: products moved to the API (MongoDB ids), so carts saved with demo ids are cleared.
      version: 2,
      migrate: () => ({ items: [] }),
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
