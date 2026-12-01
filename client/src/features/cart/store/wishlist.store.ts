import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_KEYS } from "@/constants/app";

type WishlistState = {
  ids: string[];
  toggle: (productId: string) => void;
};

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (productId) =>
        set((state) => ({
          ids: state.ids.includes(productId) ? state.ids.filter((id) => id !== productId) : [...state.ids, productId],
        })),
    }),
    {
      name: STORAGE_KEYS.wishlist,
      // v2: products moved to the API (MongoDB ids), so wishlists saved with demo ids are cleared.
      version: 2,
      migrate: () => ({ ids: [] }),
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
