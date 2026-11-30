"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";
import { useListing } from "./listing-provider";

/** Wraps the server-rendered results and dims them while new results load. */
export function ListingResults({ children }: { children: ReactNode }) {
  const { isPending } = useListing();
  return (
    <div aria-busy={isPending} className={cn("transition-opacity duration-200", isPending && "pointer-events-none opacity-50")}>
      {children}
    </div>
  );
}

/**
 * Empty state. `scopeEmpty` means the page itself has no products yet (e.g. a new
 * category); otherwise the shopper's filters removed everything.
 */
export function EmptyResults({ scopeEmpty = false }: { scopeEmpty?: boolean }) {
  const { clearFilters } = useListing();
  if (scopeEmpty) {
    return (
      <div className="grid place-items-center border border-dashed border-border-strong px-6 py-16 text-center">
        <p className="heading-display text-display-sm">Nothing here yet</p>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">New pieces are on their way. In the meantime, have a look at the rest of the collection.</p>
        <Link
          href={ROUTES.shop}
          className="mt-6 inline-flex h-11 items-center bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          Shop all products
        </Link>
      </div>
    );
  }
  return (
    <div className="grid place-items-center border border-dashed border-border-strong px-6 py-16 text-center">
      <p className="heading-display text-display-sm">No products match</p>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">Try removing a filter or two to see more of the collection.</p>
      <button
        type="button"
        onClick={clearFilters}
        className="mt-6 inline-flex h-11 items-center bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
      >
        Clear all filters
      </button>
    </div>
  );
}
