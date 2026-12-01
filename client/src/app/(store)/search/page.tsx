import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ROUTES } from "@/constants/routes";
import { ListingView } from "@/features/catalog/views/listing-view";
import { getStore } from "@/features/store/services/store.service";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  // The query is only known at request time, so the page streams inside Suspense.
  return (
    <Suspense fallback={<div className="container-page min-h-[60vh] pt-8" aria-busy="true" />}>
      <SearchResults searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchResults({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const params = await searchParams;
  const query = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim() ?? "";

  if (!query) return <EmptySearch />;

  return (
    <ListingView
      title={`Results for “${query}”`}
      breadcrumbs={[{ label: "Shop", href: ROUTES.shop }]}
      basePath={ROUTES.search}
      searchParams={searchParams}
      scope={{ kind: "search", query }}
      fixedParams={{ q: query }}
    />
  );
}

/** Shown at /search with no query: a search box and quick suggestions. */
async function EmptySearch() {
  const store = await getStore();
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16 text-center">
      <div className="w-full max-w-lg">
        <h1 className="heading-display text-display-md">Search the store</h1>
        <form action={ROUTES.search} role="search" className="mt-6 flex gap-2">
          <label htmlFor="search-page-input" className="sr-only">
            Search products
          </label>
          <input
            id="search-page-input"
            name="q"
            type="search"
            placeholder="Kurta, jeans, sneakers…"
            className="h-12 min-w-0 flex-1 rounded-full border border-border-strong bg-background px-5 text-[0.9375rem] focus:border-accent focus:outline-none"
          />
          <button type="submit" className="h-12 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
            Search
          </button>
        </form>
        <p className="eyebrow mt-8 text-muted-foreground">Popular searches</p>
        <ul className="mt-3 flex flex-wrap justify-center gap-2">
          {store.popularSearches.map((term) => (
            <li key={term}>
              <Link href={ROUTES.searchFor(term)} className="inline-flex h-9 items-center rounded-full bg-surface px-4 text-sm font-medium hover:bg-surface-strong">
                {term}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
