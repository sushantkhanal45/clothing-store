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
  update: (patch: Partial<ListingQuery>) => void;
  toggle: (key: MultiFacetKey, value: string) => void;
  clearFilters: () => void;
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

  const navigate = (next: ListingQuery) => {
    startTransition(() => {
      setOptimisticQuery(next);
      const params = new URLSearchParams(fixedParams);
      new URLSearchParams(serializeListingQuery(next)).forEach((value, key) => params.set(key, value));
      const search = params.toString();
      router.push(search ? `${basePath}?${search}` : basePath, { scroll: false });
    });
  };

  const value: ListingContextValue = {
    query: optimisticQuery,
    isPending,
    update: (patch) => navigate({ ...optimisticQuery, ...patch }),
    toggle: (key, item) => {
      const current = optimisticQuery[key];
      navigate({ ...optimisticQuery, [key]: current.includes(item) ? current.filter((v) => v !== item) : [...current, item] });
    },
    clearFilters: () => navigate({ ...EMPTY_FILTERS, sort: optimisticQuery.sort }),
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
