import Link from "next/link";
import { Suspense } from "react";
import { ProductCard, ProductCardSkeleton } from "../components/product-card";
import { FilterGroups } from "../components/listing/filter-groups";
import { FilterSheet } from "../components/listing/filter-sheet";
import { ListingProvider } from "../components/listing/listing-provider";
import { EmptyResults, ListingResults } from "../components/listing/listing-results";
import { LoadMore } from "../components/listing/load-more";
import { ActiveFilters, DesktopListingBar, MobileListingBar } from "../components/listing/listing-toolbar";
import { applyListingQuery, applyScope, buildFacets, parseListingQuery } from "../lib/listing";
import { PAGE_SIZE, type ListingScope, type MultiFacetKey } from "../models/listing.model";
import { getCatalog } from "../services/catalog.service";
import { ROUTES } from "@/constants/routes";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type Crumb = { label: string; href: string };

type ListingViewProps = {
  title: string;
  description?: string;
  /** Crumbs between Home and the current page. */
  breadcrumbs?: Crumb[];
  /** Path the filters navigate within, e.g. "/shop". */
  basePath: string;
  searchParams: SearchParams;
  /** Products the page starts from. Defaults to the whole catalogue. */
  scope?: ListingScope;
  /** URL params kept while filtering (e.g. the search query). */
  fixedParams?: Record<string, string>;
  /** Facets that make no sense on this page (e.g. Department on a department page). */
  hiddenFacets?: MultiFacetKey[];
};

/**
 * Product listing page: title renders in the static shell; filters and results depend
 * on the URL, so they stream in inside a Suspense boundary.
 */
export function ListingView({ title, description, breadcrumbs = [], basePath, searchParams, scope = { kind: "all" }, fixedParams, hiddenFacets }: ListingViewProps) {
  return (
    <div className="container-page pt-4 pb-12 lg:pt-8 lg:pb-20">
      <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
        <ol className="flex items-center gap-1.5">
          <li>
            <Link href={ROUTES.home} className="hover:text-foreground">
              Home
            </Link>
          </li>
          {breadcrumbs.map((crumb) => (
            <li key={crumb.href} className="flex items-center gap-1.5">
              <span aria-hidden="true">/</span>
              <Link href={crumb.href} className="hover:text-foreground">
                {crumb.label}
              </Link>
            </li>
          ))}
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-foreground">
            {title}
          </li>
        </ol>
      </nav>
      <h1 className="heading-display mt-2 text-display-md lg:mt-3">{title}</h1>
      {description && <p className="mt-2 max-w-xl text-sm text-muted-foreground lg:text-[0.9375rem]">{description}</p>}

      <Suspense fallback={<ListingSkeleton />}>
        <ListingContent basePath={basePath} searchParams={searchParams} scope={scope} fixedParams={fixedParams} hiddenFacets={hiddenFacets} />
      </Suspense>
    </div>
  );
}

type ListingContentProps = Pick<ListingViewProps, "basePath" | "searchParams" | "fixedParams" | "hiddenFacets"> & { scope: ListingScope };

async function ListingContent({ basePath, searchParams, scope, fixedParams, hiddenFacets }: ListingContentProps) {
  const [params, catalog] = await Promise.all([searchParams, getCatalog()]);
  const scoped = applyScope(catalog, scope);
  const query = parseListingQuery(params);
  const products = applyListingQuery(scoped, query);
  const facets = buildFacets(scoped, query);
  // Only the pages asked for are sent to the browser: 24 products, then 48 after one Load more…
  const visible = products.slice(0, query.page * PAGE_SIZE);

  return (
    <ListingProvider basePath={basePath} query={query} fixedParams={fixedParams}>
      <div className="mt-4 lg:mt-8">
        <MobileListingBar total={products.length} />
        <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 xl:gap-12">
          <aside aria-label="Filters" className="hidden lg:block">
            <div className="sticky top-[calc(var(--header-offset)+1.5rem)] max-h-[calc(100dvh-var(--header-offset)-3rem)] overflow-y-auto overscroll-contain pr-2">
              <FilterGroups facets={facets} hidden={hiddenFacets} />
            </div>
          </aside>

          <div>
            <DesktopListingBar total={products.length} />
            <ActiveFilters facets={facets} />
            <ListingResults>
              {products.length > 0 ? (
                <ul className="grid grid-cols-2 gap-x-3 gap-y-8 max-lg:mt-4 sm:grid-cols-3 lg:gap-x-5 lg:gap-y-10 xl:grid-cols-4">
                  {visible.map((product, index) => (
                    <li key={product.id} data-listing-item={index}>
                      <ProductCard
                        product={product}
                        priority={index < 4}
                        imageSizes="(min-width: 1280px) 20vw, (min-width: 1024px) 26vw, (min-width: 640px) 31vw, 48vw"
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyResults scopeEmpty={scoped.length === 0} />
              )}
              <LoadMore shown={visible.length} total={products.length} />
            </ListingResults>
          </div>
        </div>
        <FilterSheet facets={facets} total={products.length} hidden={hiddenFacets} />
      </div>
    </ListingProvider>
  );
}

function ListingSkeleton() {
  return (
    <div className="mt-4 lg:mt-8 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 xl:gap-12" aria-hidden="true">
      <div className="hidden space-y-6 lg:block">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="space-y-3">
            <div className="h-4 w-24 animate-pulse bg-surface" />
            <div className="h-3 w-40 animate-pulse bg-surface" />
            <div className="h-3 w-32 animate-pulse bg-surface" />
          </div>
        ))}
      </div>
      <div>
        <div className="mb-4 h-10 animate-pulse bg-surface lg:w-64 lg:ml-auto" />
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:gap-x-5 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Whole listing page placeholder, for routes that must wait for the URL before they know their title. */
export function ListingPageSkeleton() {
  return (
    <div className="container-page pt-4 pb-12 lg:pt-8 lg:pb-20" aria-busy="true">
      <div className="h-3 w-32 animate-pulse bg-surface" />
      <div className="mt-3 h-9 w-56 animate-pulse bg-surface lg:mt-4 lg:h-11 lg:w-72" />
      <div className="mt-3 h-3.5 w-full max-w-md animate-pulse bg-surface" />
      <ListingSkeleton />
    </div>
  );
}
