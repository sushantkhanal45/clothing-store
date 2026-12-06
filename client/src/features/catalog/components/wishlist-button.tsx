"use client";

import { Heart } from "lucide-react";
import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useWishlist } from "@/features/cart/view-models/use-cart";
import { cn } from "@/lib/cn";

export function WishlistButton({ productId, productName, className }: { productId: string; productName: string; className?: string }) {
  const wishlist = useWishlist();
  const active = wishlist.has(productId);
  const reduceMotion = useReducedMotion();

  return (
    <button
      type="button"
      onClick={() => wishlist.toggle(productId)}
      aria-pressed={active}
      aria-label={active ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
      className={cn(
        "grid size-10 place-items-center text-foreground transition-colors hover:text-accent",
        className,
      )}
    >
      <m.span
        key={String(active)}
        initial={reduceMotion || !active ? false : { scale: 0.6 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 18 }}
        className="glass grid size-8 place-items-center rounded-full"
      >
        <Heart
          className={cn("size-4", active && "fill-accent text-accent")}
          strokeWidth={1.75}
        />
      </m.span>
    </button>
  );
}
