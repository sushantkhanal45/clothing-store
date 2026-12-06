"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";
import { ProductCard } from "@/features/catalog/components/product-card";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import { useHydrated } from "@/lib/use-hydrated";
import { fetchSavedProducts } from "../lib/wishlist-items";
import { useWishlist } from "../view-models/use-cart";

/**
 * Saved products. The saved ids live in the browser; the products for them are loaded from the
 * shop once each (null: the shop no longer shows it), so removing one here loads nothing.
 */
export function WishlistView() {
  const wishlist = useWishlist();
  const hydrated = useHydrated();
  const [loaded, setLoaded] = useState<ReadonlyMap<string, ProductSummary | null>>(new Map());
  const [failed, setFailed] = useState(false);
  const missing = wishlist.ids.filter((id) => !loaded.has(id)).join(",");

  useEffect(() => {
    if (!hydrated || !missing) return;
    const ids = missing.split(",");
    const controller = new AbortController();
    fetchSavedProducts(ids, controller.signal).then(
      (products) =>
        setLoaded((previous) => {
          const next = new Map(previous);
          for (const id of ids) next.set(id, products.find((product) => product.id === id) ?? null);
          return next;
        }),
      () => !controller.signal.aborted && setFailed(true),
    );
    return () => controller.abort();
  }, [hydrated, missing]);

  if (failed) {
    return <p className="grid min-h-[50vh] place-items-center text-center text-sm text-muted-foreground">Your saved pieces couldn&apos;t be loaded. Please refresh the page.</p>;
  }
  if (!hydrated || missing) return <div className="min-h-[50vh]" aria-busy="true" />;

  const saved = wishlist.ids.flatMap((id) => loaded.get(id) ?? []);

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
