"use client";

import { Heart, House, LayoutGrid, ShoppingBag, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart, useWishlist } from "@/features/cart/view-models/use-cart";
import { cn } from "@/lib/cn";
import { CountBadge } from "./header-actions";
import { ROUTES } from "@/constants/routes";

type Tab = { label: string; path: string; icon: LucideIcon; count?: "cart" | "wishlist" };

const TABS: Tab[] = [
  { label: "Home", path: ROUTES.home, icon: House },
  { label: "Shop", path: ROUTES.shop, icon: LayoutGrid },
  { label: "Wishlist", path: ROUTES.wishlist, icon: Heart, count: "wishlist" },
  { label: "Cart", path: ROUTES.cart, icon: ShoppingBag, count: "cart" },
];

function BottomNavBar({ activePath }: { activePath: string | null }) {
  const cart = useCart();
  const wishlist = useWishlist();

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-safe backdrop-blur-md lg:hidden"
    >
      <ul className="grid h-[var(--bottom-nav-height)] grid-cols-4">
        {TABS.map((tab) => {
          const target = tab.path;
          const active = activePath !== null && (tab.path === ROUTES.home ? activePath === target : activePath.startsWith(target));
          const Icon = tab.icon;
          const count = tab.count === "cart" ? cart.count : tab.count === "wishlist" ? wishlist.count : 0;
          return (
            <li key={tab.label}>
              <Link
                href={target}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold transition-colors",
                  active ? "text-accent" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="relative grid size-6 place-items-center">
                  <Icon className={cn("size-[1.3rem]", active && tab.icon === Heart && "fill-accent")} strokeWidth={active ? 2 : 1.6} />
                  <CountBadge
                    count={count}
                    bumpKey={tab.count === "cart" ? cart.lastAddedAt || undefined : undefined}
                    className="-top-1.5 -right-2.5"
                  />
                </span>
                {tab.label}
                {count > 0 && <span className="sr-only">, {count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Fixed mobile tab bar. Reads the pathname, so it renders inside a Suspense boundary. */
export function BottomNav() {
  return <BottomNavBar activePath={usePathname()} />;
}

/** Same bar without an active tab, used as the Suspense fallback during prerendering. */
export function BottomNavFallback() {
  return <BottomNavBar activePath={null} />;
}
