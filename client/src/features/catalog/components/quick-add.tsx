"use client";

import { cn } from "@/lib/cn";
import { QuickAddForm, type QuickAddProduct } from "./quick-add-form";

/**
 * Desktop hover panel on product cards: choose colour and size, then Add to cart.
 * Hidden on touch screens, which use QuickAddSheet instead.
 */
export function QuickAdd({ product }: { product: QuickAddProduct }) {
  return (
    <div
      className={cn(
        "glass absolute inset-x-2 bottom-2 z-20 hidden translate-y-2 rounded-lg p-2.5 opacity-0 transition duration-200",
        "[@media(hover:hover)]:lg:block group-hover:translate-y-0 group-hover:opacity-100 focus-within:translate-y-0 focus-within:opacity-100",
      )}
    >
      <QuickAddForm product={product} layout="compact" />
    </div>
  );
}
