"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button";
import type { CardProduct } from "../../lib/card-product";
import { fetchMoreProducts } from "../../lib/more-products";
import { PAGE_SIZE } from "../../models/listing.model";
import { ProductCard } from "../product-card";
import { useListing } from "./listing-provider";

type FetchedPage = { page: number; products: CardProduct[] };

type ListingGridProps = {
  /** Pages the server drew: ?page= from the address, at most MAX_PAGE_ON_LOAD. */
  pagesShown: number;
  /** How many products the server drew. */
  shownOnLoad: number;
  /** Products in the list when the server drew it. */
  total: number;
  /** The cards' `sizes` hint, as for the server-drawn ones. */
  imageSizes: string;
  /** The server-drawn products, as <li> elements. */
  children: ReactNode;
};

/**
 * The results grid, with "Showing 24 of 120 products" and Load more under it.
 *
 * The server draws the pages the address asks for (?page=3 draws three). Load more fetches only
 * the next page (GET /shop/more) and adds it here, so pages already shown aren't sent again and
 * shoppers can go as far as the list goes. The address follows (?page=4), so a reload draws
 * about as many again. When the shopper opens a product and comes back, Next keeps this page as
 * it was, the added products included.
 *
 * Load more is a real link (?page=2): it works before the page's scripts have loaded and search
 * engines can follow it. Keyboard focus moves to the first new product.
 *
 * Give it a `key` that changes with the list (filters, sort, search): pages fetched for one list
 * mustn't be added to another.
 */
export function ListingGrid({ pagesShown, shownOnLoad, total: totalOnLoad, imageSizes, children }: ListingGridProps) {
  const { query, hrefFor } = useListing();
  const [fetched, setFetched] = useState<FetchedPage[]>([]);
  const [latestTotal, setLatestTotal] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "failed">("idle");
  const loading = useRef(false);
  const focusFrom = useRef<number | null>(null);

  // Only pages after the server's. If the server has since drawn more itself (a refresh of
  // ?page=4), the ones it now draws aren't shown twice.
  const extra = fetched.filter((page) => page.page > pagesShown);
  const lastPage = pagesShown + extra.length;
  const seen = new Set<string>();
  // A product added to the shop meanwhile can move one along into the next page: shown once.
  const added = extra.flatMap((page) => page.products).filter((product) => !seen.has(product.id) && seen.add(product.id));
  const shown = shownOnLoad + added.length;
  const total = latestTotal ?? totalOnLoad;
  const more = lastPage * PAGE_SIZE < total;

  useEffect(() => {
    const from = focusFrom.current;
    if (from === null || shown <= from) return;
    focusFrom.current = null;
    document.querySelector<HTMLElement>(`[data-listing-item="${from}"] a`)?.focus({ preventScroll: true });
  }, [shown]);

  async function loadMore(event: MouseEvent<HTMLAnchorElement>) {
    // With scripts running, the next page is added here instead of loading ?page=N.
    event.preventDefault();
    if (loading.current) return;
    loading.current = true;
    const page = lastPage + 1;
    const href = hrefFor({ ...query, page });
    focusFrom.current = shown;
    setStatus("loading");
    try {
      const next = await fetchMoreProducts(href);
      setFetched((pages) => [...pages.filter((earlier) => earlier.page < page), { page, products: next.products }]);
      setLatestTotal(next.total);
      setStatus("idle");
      // The address follows, so a reload draws as many pages again (up to MAX_PAGE_ON_LOAD).
      window.history.replaceState(null, "", href);
    } catch {
      focusFrom.current = null;
      setStatus("failed");
    } finally {
      loading.current = false;
    }
  }

  return (
    <>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-8 max-lg:mt-4 sm:grid-cols-3 lg:gap-x-5 lg:gap-y-10 xl:grid-cols-4">
        {children}
        {added.map((product, index) => (
          <li key={product.id} data-listing-item={shownOnLoad + index}>
            <ProductCard product={product} imageSizes={imageSizes} />
          </li>
        ))}
      </ul>

      {total > PAGE_SIZE && (
        <div className="mt-10 flex flex-col items-center gap-4 lg:mt-14">
          <p role="status" className="text-center text-sm text-muted-foreground">
            {shown >= total ? `Showing all ${total} products` : `Showing ${shown} of ${total} products`}
          </p>
          <div aria-hidden="true" className="h-0.5 w-48 bg-border">
            <div className="h-full bg-foreground transition-[width] duration-300" style={{ width: `${Math.min(shown / total, 1) * 100}%` }} />
          </div>
          {status === "failed" && (
            <p role="alert" className="text-center text-sm text-danger">
              The next products couldn&apos;t be loaded. Check your connection and try again.
            </p>
          )}
          {more && (
            <Link
              href={hrefFor({ ...query, page: lastPage + 1 })}
              scroll={false}
              replace
              prefetch={false}
              onClick={loadMore}
              aria-disabled={status === "loading"}
              className={buttonClasses({ variant: "secondary", size: "lg", className: "min-w-48" })}
            >
              <LoaderCircle aria-hidden="true" className={status === "loading" ? "animate-spin" : "hidden"} />
              <span>{status === "loading" ? "Loading…" : status === "failed" ? "Try again" : `Load ${Math.min(PAGE_SIZE, total - lastPage * PAGE_SIZE)} more`}</span>
            </Link>
          )}
        </div>
      )}
    </>
  );
}
