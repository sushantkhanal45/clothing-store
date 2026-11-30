"use client";

import type { ReactNode } from "react";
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

export function EmptyResults() {
  const { clearFilters } = useListing();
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
