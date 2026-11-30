"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { useCart } from "@/features/cart/view-models/use-cart";
import { cn } from "@/lib/cn";
import type { ProductSummary } from "../models/product.model";

type QuickAddProps = {
  product: Pick<ProductSummary, "id" | "slug" | "name" | "sellingPrice" | "sizes" | "variants" | "colours" | "images">;
};

/**
 * Desktop hover panel: pick a size to add the first colour straight to the cart.
 * Size choice is still explicit, so there's no "Add to cart" button that skips it.
 * Hidden on touch screens, where the card opens the product page instead.
 */
export function QuickAdd({ product }: QuickAddProps) {
  const cart = useCart();
  const [added, setAdded] = useState<string | null>(null);
  const colour = product.colours[0]?.name ?? "";
  const singleSize = product.sizes.length === 1;

  function add(size: string) {
    const variant = product.variants.find((v) => v.colour === colour && v.size === size);
    if (!variant || variant.stock < 1) return;
    cart.addItem({
      productId: product.id,
      variantId: variant.id,
      slug: product.slug,
      name: product.name,
      size,
      colour,
      quantity: 1,
      unitPrice: variant.price ?? product.sellingPrice,
      image: product.images[0],
    });
    setAdded(size);
    window.setTimeout(() => setAdded(null), 1600);
  }

  return (
    <div
      className={cn(
        "absolute inset-x-2 bottom-2 z-10 hidden translate-y-2 bg-background/95 p-2.5 opacity-0 shadow-[0_1px_0_var(--border)] backdrop-blur-sm transition duration-200",
        "[@media(hover:hover)]:lg:block group-hover:translate-y-0 group-hover:opacity-100 focus-within:translate-y-0 focus-within:opacity-100",
      )}
    >
      <p className="mb-2 flex items-center justify-between text-2xs font-semibold tracking-wide text-muted-foreground uppercase">
        {added ? (
          <span className="flex items-center gap-1 text-success" role="status">
            <Check className="size-3.5" /> Added · {added}
          </span>
        ) : (
          <span>{singleSize ? "Quick add" : `Quick add · ${colour}`}</span>
        )}
      </p>
      <div className="flex flex-wrap gap-1">
        {product.sizes.map((size) => {
          const stock = product.variants.find((v) => v.colour === colour && v.size === size)?.stock ?? 0;
          return (
            <button
              key={size}
              type="button"
              disabled={stock < 1}
              onClick={() => add(size)}
              aria-label={`Add ${product.name}, size ${size}, to cart`}
              className={cn(
                "h-8 min-w-9 flex-1 rounded-xs border border-border-strong px-2 text-xs font-semibold transition-colors",
                "hover:border-foreground hover:bg-foreground hover:text-background",
                "disabled:cursor-not-allowed disabled:text-subtle-foreground disabled:line-through disabled:hover:border-border-strong disabled:hover:bg-transparent",
              )}
            >
              {singleSize ? "Add to cart" : size}
            </button>
          );
        })}
      </div>
    </div>
  );
}
