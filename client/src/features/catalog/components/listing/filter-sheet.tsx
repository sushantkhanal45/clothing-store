"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { activeFilterCount } from "../../lib/listing";
import type { ListingFacets, MultiFacetKey } from "../../models/listing.model";
import { FilterGroups } from "./filter-groups";
import { useListing } from "./listing-provider";

/**
 * Mobile/tablet filters as a bottom sheet (native <dialog>: focus trap, Escape and
 * inert background for free). Filters apply as you tap; the footer shows the live count.
 */
export function FilterSheet({ facets, total, hidden }: { facets: ListingFacets; total: number; hidden?: MultiFacetKey[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { query, sheetOpen, setSheetOpen, clearFilters, isPending } = useListing();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (sheetOpen && !dialog.open) {
      dialog.showModal();
      document.documentElement.style.overflow = "hidden";
    } else if (!sheetOpen && dialog.open) {
      dialog.close();
    }
  }, [sheetOpen]);

  const close = () => setSheetOpen(false);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Filters"
      onClose={() => {
        document.documentElement.style.overflow = "";
        setSheetOpen(false);
      }}
      onClick={(event) => event.target === dialogRef.current && close()}
      className={cn(
        "fixed inset-x-0 top-auto bottom-0 m-0 flex max-h-[88dvh] w-full max-w-none flex-col rounded-t-3xl bg-background p-0 text-foreground not-open:hidden lg:hidden",
        "translate-y-full transition-[translate,overlay,display] transition-discrete duration-300 ease-out open:translate-y-0 starting:open:translate-y-full",
        "backdrop:bg-black/0 backdrop:transition-[background-color,overlay,display] backdrop:transition-discrete backdrop:duration-300 open:backdrop:bg-black/40 starting:open:backdrop:bg-black/0",
      )}
    >
      <div className="flex shrink-0 flex-col items-center border-b border-border px-4 pt-2.5 pb-3">
        <span aria-hidden="true" className="h-1 w-10 rounded-full bg-border-strong" />
        <div className="mt-3 flex w-full items-center justify-between">
          <h2 className="text-base font-bold">
            Filters
            {activeFilterCount(query) > 0 && <span className="ml-2 text-sm font-medium text-muted-foreground">({activeFilterCount(query)})</span>}
          </h2>
          <button type="button" onClick={close} aria-label="Close filters" className="-mr-2 grid size-10 place-items-center rounded-full hover:bg-surface">
            <X className="size-5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-2">
        <FilterGroups facets={facets} hidden={hidden} />
      </div>

      <div className="flex shrink-0 gap-2 border-t border-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button variant="secondary" onClick={clearFilters} disabled={activeFilterCount(query) === 0} className="flex-1">
          Clear all
        </Button>
        <Button onClick={close} className="flex-[2] tabular" aria-live="polite">
          {isPending ? "Updating…" : `Show ${total} ${total === 1 ? "product" : "products"}`}
        </Button>
      </div>
    </dialog>
  );
}
