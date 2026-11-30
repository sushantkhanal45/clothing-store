"use client";

import { Heart, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useCart, useWishlist } from "@/features/cart/view-models/use-cart";
import { cn } from "@/lib/cn";
import { ROUTES } from "@/constants/routes";

const iconLink =
  "relative grid size-11 place-items-center text-foreground transition-colors hover:text-accent [&_svg]:size-[1.3rem]";

export function CountBadge({ count, bumpKey, className }: { count: number; bumpKey?: number; className?: string }) {
  if (count < 1) return null;
  return (
    <span
      key={bumpKey}
      aria-hidden="true"
      className={cn(
        "tabular absolute top-1.5 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.625rem] leading-none font-bold text-accent-foreground",
        bumpKey ? "animate-cart-bump" : "",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/** Cart icon with live item count; the badge bumps whenever an item is added. */
export function CartLink({ className }: { className?: string }) {
  const cart = useCart();
  return (
    <Link href={ROUTES.cart} className={cn(iconLink, className)} aria-label={`Cart, ${cart.count} ${cart.count === 1 ? "item" : "items"}`}>
      <ShoppingBag strokeWidth={1.6} />
      <CountBadge count={cart.count} bumpKey={cart.lastAddedAt || undefined} />
    </Link>
  );
}

export function WishlistLink({ className }: { className?: string }) {
  const wishlist = useWishlist();
  return (
    <Link href={ROUTES.wishlist} className={cn(iconLink, className)} aria-label={`Wishlist, ${wishlist.count} saved`}>
      <Heart strokeWidth={1.6} />
      <CountBadge count={wishlist.count} />
    </Link>
  );
}
