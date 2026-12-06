import type { Metadata } from "next";
import { WishlistView } from "@/features/cart/views/wishlist-view";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

/** The saved ids live in the browser, so the view loads just those products itself (GET /wishlist/items). */
export default function WishlistPage() {
  return (
    <div className="container-page pt-6 pb-16 lg:pt-10 lg:pb-24">
      <h1 className="heading-display mb-2 text-display-md">Wishlist</h1>
      <WishlistView />
    </div>
  );
}
