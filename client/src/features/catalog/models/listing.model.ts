import type { ProductSource } from "@/features/home/models/homepage.model";

/** Product listing (shop / category / collection pages): filters, sorting and facets. */

/** Which products a listing page starts from, before the shopper filters. */
export type ListingScope =
  | { kind: "all" }
  | { kind: "department"; department: string }
  | { kind: "category"; categorySlug: string }
  | { kind: "source"; source: ProductSource }
  | { kind: "search"; query: string };

export const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
] as const;
export type SortValue = (typeof SORT_OPTIONS)[number]["value"];

export const PRICE_RANGES = [
  { value: "under-1500", label: "Under Rs. 1,500", min: 0, max: 1499 },
  { value: "1500-3000", label: "Rs. 1,500 – 3,000", min: 1500, max: 3000 },
  { value: "3000-5000", label: "Rs. 3,000 – 5,000", min: 3001, max: 5000 },
  { value: "over-5000", label: "Over Rs. 5,000", min: 5001, max: Number.POSITIVE_INFINITY },
] as const;
export type PriceRangeValue = (typeof PRICE_RANGES)[number]["value"];

/** The current filter + sort state. Mirrors the URL search params. */
export type ListingQuery = {
  departments: string[]; // "women", "men", …
  categories: string[]; // product type slugs: "shirts", "jeans", …
  sizes: string[]; // raw size labels: "M", "40", "One Size"
  colours: string[]; // colour slugs: "black", "light-wash"
  price: PriceRangeValue | null;
  inStock: boolean;
  sort: SortValue;
  /** How many pages of results are shown ("Load more" adds one). Filters and sorting go back to 1. */
  page: number;
};

/** Products per "page": fills 2, 3 and 4 columns evenly. */
export const PAGE_SIZE = 24;
/**
 * The most pages one list shows: 240 products. Load more re-renders every page shown so far, so
 * without a cap one link (?page=25) would render the whole catalogue, several megabytes, at once.
 * Past it, the list asks for a filter or a sort instead.
 */
export const MAX_PAGE = 10;

export type FacetOption = {
  value: string;
  label: string;
  /** Matching products if this option were toggled on, given the other active filters. */
  count: number;
  selected: boolean;
  /** Colour facets only. */
  hex?: string;
};

export type ListingFacets = {
  departments: FacetOption[];
  categories: FacetOption[];
  sizes: FacetOption[];
  colours: FacetOption[];
  prices: FacetOption[];
  /** Products available to order, given the other active filters. */
  inStockCount: number;
};

/** Multi-select facet keys, in display order. */
export type MultiFacetKey = "departments" | "categories" | "sizes" | "colours";
