"use client";

import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { activeFilterCount } from "../../lib/listing";
import { PRICE_RANGES, SORT_OPTIONS, type ListingFacets, type SortValue } from "../../models/listing.model";
import { useListing } from "./listing-provider";

function SortSelect({ className }: { className?: string }) {
  const { query, update } = useListing();
  return (
    <label className={cn("relative inline-flex items-center", className)}>
      <span className="sr-only">Sort by</span>
      <select
        value={query.sort}
        onChange={(event) => update({ sort: event.target.value as SortValue })}
        className="h-10 w-full cursor-pointer appearance-none rounded-xs border border-border-strong bg-background pr-9 pl-3 text-sm font-semibold hover:border-foreground focus:border-accent focus:outline-none"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 size-4 text-muted-foreground" />
    </label>
  );
}

/** Sticky bar under the header on mobile/tablet: open filters, sort. */
export function MobileListingBar({ total }: { total: number }) {
  const { query, setSheetOpen } = useListing();
  const active = activeFilterCount(query);
  return (
    <div className="sticky top-[var(--header-offset)] z-30 -mx-4 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xs border border-foreground text-sm font-semibold"
        >
          <SlidersHorizontal aria-hidden="true" className="size-4" />
          Filters
          {active > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-2xs font-bold text-accent-foreground tabular">
              {active}
            </span>
          )}
        </button>
        <SortSelect className="flex-1" />
      </div>
      <p className="mt-2 text-xs text-muted-foreground tabular" aria-live="polite">
        {total} {total === 1 ? "product" : "products"}
      </p>
    </div>
  );
}

/** Desktop row above the grid: result count and sort. */
export function DesktopListingBar({ total }: { total: number }) {
  return (
    <div className="mb-4 hidden items-center justify-between gap-4 lg:flex">
      <p className="text-sm text-muted-foreground tabular" aria-live="polite">
        {total} {total === 1 ? "product" : "products"}
      </p>
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">Sort by</span>
        <SortSelect className="w-52" />
      </div>
    </div>
  );
}

/** Removable chips for each active filter, plus "Clear all". */
export function ActiveFilters({ facets }: { facets: ListingFacets }) {
  const { query, toggle, update, clearFilters } = useListing();
  const label = (options: { value: string; label: string }[], value: string) =>
    options.find((option) => option.value === value)?.label ?? value;

  const chips = [
    ...query.departments.map((v) => ({ key: `d-${v}`, text: label(facets.departments, v), remove: () => toggle("departments", v) })),
    ...query.categories.map((v) => ({ key: `c-${v}`, text: label(facets.categories, v), remove: () => toggle("categories", v) })),
    ...query.sizes.map((v) => ({ key: `s-${v}`, text: `Size ${v}`, remove: () => toggle("sizes", v) })),
    ...query.colours.map((v) => ({ key: `col-${v}`, text: label(facets.colours, v), remove: () => toggle("colours", v) })),
    ...(query.price
      ? [{ key: "price", text: PRICE_RANGES.find((r) => r.value === query.price)!.label, remove: () => update({ price: null }) }]
      : []),
    ...(query.inStock ? [{ key: "stock", text: "In stock", remove: () => update({ inStock: false }) }] : []),
  ];

  if (chips.length === 0) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center gap-2 max-lg:mt-4">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.remove}
          aria-label={`Remove filter: ${chip.text}`}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-surface pr-2 pl-3 text-xs font-semibold transition-colors hover:bg-surface-strong"
        >
          {chip.text}
          <X aria-hidden="true" className="size-3.5" />
        </button>
      ))}
      <button type="button" onClick={clearFilters} className="ml-1 text-xs font-semibold underline underline-offset-4 hover:text-accent">
        Clear all
      </button>
    </div>
  );
}
