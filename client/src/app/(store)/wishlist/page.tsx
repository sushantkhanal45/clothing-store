import type { Metadata } from "next";
import { WishlistView } from "@/features/cart/views/wishlist-view";
import { getCatalog } from "@/features/catalog/services/catalog.service";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default async function WishlistPage() {
  const catalog = await getCatalog();
  return (
    <div className="container-page pt-6 pb-16 lg:pt-10 lg:pb-24">
      <h1 className="heading-display mb-2 text-display-md">Wishlist</h1>
      <WishlistView catalog={catalog} />
    </div>
  );
}
