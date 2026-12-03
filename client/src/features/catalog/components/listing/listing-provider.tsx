"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useOptimistic, useState, useTransition, type ReactNode } from "react";
import { EMPTY_FILTERS, serializeListingQuery } from "../../lib/listing";
import type { ListingQuery, MultiFacetKey } from "../../models/listing.model";

type ListingContextValue = {
  /** Current state, updated optimistically so controls respond before results arrive. */
  query: ListingQuery;
  /** True while new results are loading. */
  isPending: boolean;
  /** Changes filters or sorting, going back to the first page of results. */
  update: (patch: Partial<ListingQuery>) => void;
  toggle: (key: MultiFacetKey, value: string) => void;
  clearFilters: () => void;
  /** The URL for a listing state on this page (keeps fixed params such as the search query). */
  hrefFor: (query: ListingQuery) => string;
  sheetOpen: boolean;
  setSheetOpen: (open: boolean) => void;
};

const ListingContext = createContext<ListingContextValue | null>(null);

/**
 * ViewModel for a product listing. Filter state lives in the URL; changing it pushes a
 * new URL (so Back undoes a filter) and the server re-renders the results.
 */
export function ListingProvider({
  basePath,
  query,
  fixedParams,
  children,
}: {
  basePath: string;
  query: ListingQuery;
  fixedParams?: Record<string, string>;
  children: ReactNode;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [optimisticQuery, setOptimisticQuery] = useOptimistic(query);
  const [sheetOpen, setSheetOpen] = useState(false);

  const hrefFor = (next: ListingQuery) => {
    const params = new URLSearchParams(fixedParams);
    new URLSearchParams(serializeListingQuery(next)).forEach((value, key) => params.set(key, value));
    const search = params.toString();
    return search ? `${basePath}?${search}` : basePath;
  };

  const navigate = (next: ListingQuery) => {
    startTransition(() => {
      setOptimisticQuery(next);
      router.push(hrefFor(next), { scroll: false });
    });
  };

  const value: ListingContextValue = {
    query: optimisticQuery,
    isPending,
    update: (patch) => navigate({ ...optimisticQuery, page: 1, ...patch }),
    toggle: (key, item) => {
      const current = optimisticQuery[key];
      navigate({ ...optimisticQuery, page: 1, [key]: current.includes(item) ? current.filter((v) => v !== item) : [...current, item] });
    },
    clearFilters: () => navigate({ ...EMPTY_FILTERS, sort: optimisticQuery.sort, page: 1 }),
    hrefFor,
    sheetOpen,
    setSheetOpen,
  };

  return <ListingContext.Provider value={value}>{children}</ListingContext.Provider>;
}

export function useListing() {
  const value = useContext(ListingContext);
  if (!value) throw new Error("useListing must be used inside <ListingProvider>");
  return value;
}
