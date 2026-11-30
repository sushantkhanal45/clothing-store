"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";
import { ProductCard } from "@/features/catalog/components/product-card";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import { useHydrated } from "@/lib/use-hydrated";
import { useWishlist } from "../view-models/use-cart";

/** Saved products. The catalogue comes from the server; the saved ids live in the browser. */
export function WishlistView({ catalog }: { catalog: ProductSummary[] }) {
  const wishlist = useWishlist();
  const hydrated = useHydrated();
  if (!hydrated) return <div className="min-h-[50vh]" aria-busy="true" />;

  const saved = wishlist.ids
    .map((id) => catalog.find((product) => product.id === id))
    .filter((product): product is ProductSummary => Boolean(product));

  if (saved.length === 0) {
    return (
      <div className="grid min-h-[50vh] place-items-center py-12 text-center">
        <div className="max-w-sm">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-surface">
            <Heart aria-hidden="true" className="size-7 text-muted-foreground" strokeWidth={1.5} />
          </span>
          <h2 className="heading-display mt-5 text-display-sm">No saved pieces yet</h2>
          <p className="mt-2 text-sm text-muted-foreground">Tap the heart on any product to save it here for later.</p>
          <Link href={ROUTES.shop} className={buttonClasses({ className: "mt-6" })}>
            Browse the shop
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <p className="mb-5 text-sm text-muted-foreground tabular">
        {saved.length} saved {saved.length === 1 ? "piece" : "pieces"}
      </p>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-10">
        {saved.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </>
  );
}
