"use client";

import { Heart } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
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
      <motion.span
        key={String(active)}
        initial={reduceMotion || !active ? false : { scale: 0.6 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 18 }}
        className="grid size-8 place-items-center rounded-full bg-background/90 backdrop-blur-sm"
      >
        <Heart
          className={cn("size-4", active && "fill-accent text-accent")}
          strokeWidth={1.75}
        />
      </motion.span>
    </button>
  );
}
