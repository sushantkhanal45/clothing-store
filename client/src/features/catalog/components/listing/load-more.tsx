"use client";

import { LoaderCircle } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { useEffect, useRef } from "react";
import { buttonClasses } from "@/components/ui/button";
import { MAX_PAGE, PAGE_SIZE } from "../../models/listing.model";
import { useListing } from "./listing-provider";

/**
 * "Showing 24 of 120 products" and Load more, under the results.
 * Load more is a real link (?page=2): it works before the page's scripts have loaded and
 * search engines can follow it. Otherwise the next products are added in place, the page
 * doesn't jump, and keyboard focus moves to the first new product.
 */
export function LoadMore({ shown, total }: { shown: number; total: number }) {
  const { query, hrefFor } = useListing();
  const focusFrom = useRef<number | null>(null);

  useEffect(() => {
    const from = focusFrom.current;
    if (from === null || shown <= from) return;
    focusFrom.current = null;
    document.querySelector<HTMLElement>(`[data-listing-item="${from}"] a`)?.focus({ preventScroll: true });
  }, [shown]);

  if (total <= PAGE_SIZE) return null;
  const more = shown < total && query.page < MAX_PAGE;

  return (
    <div className="mt-10 flex flex-col items-center gap-4 lg:mt-14">
      <p role="status" className="text-center text-sm text-muted-foreground">
        {shown >= total ? `Showing all ${total} products` : `Showing ${shown} of ${total} products`}
        {!more && shown < total && (
          <>
            <br />
            Use the filters or sort to find the rest.
          </>
        )}
      </p>
      <div aria-hidden="true" className="h-0.5 w-48 bg-border">
        <div className="h-full bg-foreground transition-[width] duration-300" style={{ width: `${(shown / total) * 100}%` }} />
      </div>
      {more && (
        <Link
          href={hrefFor({ ...query, page: query.page + 1 })}
          scroll={false}
          replace
          prefetch={false}
          onClick={() => {
            focusFrom.current = shown;
          }}
          className={buttonClasses({ variant: "secondary", size: "lg", className: "min-w-48" })}
        >
          <LoadMoreLabel count={Math.min(PAGE_SIZE, total - shown)} />
        </Link>
      )}
    </div>
  );
}

/** A spinner while the next products load (the button's minimum width stops it jumping). */
function LoadMoreLabel({ count }: { count: number }) {
  const { pending } = useLinkStatus();
  return (
    <>
      <LoaderCircle aria-hidden="true" className={pending ? "animate-spin" : "hidden"} />
      <span>{pending ? "Loading…" : `Load ${count} more`}</span>
    </>
  );
}
