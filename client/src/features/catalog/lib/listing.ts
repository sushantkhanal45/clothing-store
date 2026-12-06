import {
  MAX_PAGE_ON_LOAD,
  PRICE_RANGES,
  SORT_OPTIONS,
  type FacetOption,
  type ListingFacets,
  type ListingQuery,
  type PriceRangeValue,
  type SortValue,
} from "../models/listing.model";
import { matchesAllWords } from "@/features/search/lib/match";
import type { ListingScope } from "../models/listing.model";
import type { ProductSummary } from "../models/product.model";
import { selectBySource } from "./select-products";

/* ---------------------------------------------------------------- helpers */

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const DEPARTMENT_LABELS: Record<string, string> = {
  women: "Women",
  men: "Men",
  kids: "Kids",
  footwear: "Footwear",
  accessories: "Accessories",
};

/** Category slugs are "<department>-<type>", e.g. "men-shirts". */
export const departmentOf = (product: ProductSummary) => product.categorySlug.split("-")[0] ?? "";

/** A department's display name ("women" → "Women"). */
export const departmentLabel = (department: string) => DEPARTMENT_LABELS[department] ?? department;

/** Sorts department slugs into menu order (Women, Men, Kids, Footwear, Accessories, then any others). */
export const byDepartmentOrder = (a: string, b: string) => {
  const order = Object.keys(DEPARTMENT_LABELS);
  return (order.indexOf(a) + 1 || order.length + 1) - (order.indexOf(b) + 1 || order.length + 1);
};
const typeOf = (product: ProductSummary) => slugify(product.categoryName);

/** Apparel sizes first in natural order, then baby, then kids, then shoe sizes, then everything else. */
const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "0-6M", "6-12M", "12-18M", "18-24M", "2-3Y", "4-5Y", "6-7Y", "8-9Y"];
function compareSizes(a: string, b: string) {
  const ia = SIZE_ORDER.indexOf(a);
  const ib = SIZE_ORDER.indexOf(b);
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  const na = Number(a);
  const nb = Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  if (!Number.isNaN(na)) return -1;
  if (!Number.isNaN(nb)) return 1;
  return a.localeCompare(b);
}

const isOrderable = (product: ProductSummary) => product.availability === "ACTIVE";

/* ------------------------------------------------------------------ scope */

/** Narrows the catalogue to a page's scope (category, collection, search…). */
export function applyScope(products: ProductSummary[], scope: ListingScope): ProductSummary[] {
  switch (scope.kind) {
    case "all":
      return products;
    case "department":
      return products.filter((product) => departmentOf(product) === scope.department);
    case "category":
      return products.filter((product) => product.categorySlug === scope.categorySlug);
    case "source":
      return selectBySource(products, scope.source);
    case "search": {
      const text = (p: ProductSummary) =>
        [p.name, p.categoryName, p.categorySlug.replace(/-/g, " "), ...p.tags, ...p.colours.map((c) => c.name)].join(" ");
      return products.filter((product) => matchesAllWords(text(product), scope.query));
    }
  }
}

/* ------------------------------------------------------------ URL <-> query */

type SearchParams = Record<string, string | string[] | undefined>;

const list = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value.join(",") : (value ?? ""))
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

/** Reads the listing state from URL search params, ignoring anything unknown or malformed. */
export function parseListingQuery(params: SearchParams): ListingQuery {
  const sort = list(params.sort)[0];
  const price = list(params.price)[0];
  return {
    departments: list(params.department).map(slugify),
    categories: list(params.category).map(slugify),
    sizes: list(params.size),
    colours: list(params.colour).map(slugify),
    price: PRICE_RANGES.some((range) => range.value === price) ? (price as PriceRangeValue) : null,
    inStock: list(params.stock)[0] === "in",
    sort: SORT_OPTIONS.some((option) => option.value === sort) ? (sort as SortValue) : "featured",
    page: parsePage(list(params.page)[0]),
  };
}

/** "3" → 3. Anything else (missing, 0, "abc", "2.5") → 1; very large numbers stop at MAX_PAGE_ON_LOAD. */
function parsePage(value: string | undefined) {
  return Math.min(pageNumber(value) ?? 1, MAX_PAGE_ON_LOAD);
}

/** A page number from a URL ("3" → 3), or null for anything else (missing, 0, "abc", "2.5"). */
export function pageNumber(value: string | null | undefined): number | null {
  if (!value || !/^\d{1,6}$/.test(value)) return null;
  const page = Number(value);
  return page >= 1 ? page : null;
}

/** Builds the query string for a listing state. Defaults are omitted to keep URLs short. */
export function serializeListingQuery(query: ListingQuery): string {
  const params = new URLSearchParams();
  if (query.departments.length) params.set("department", query.departments.join(","));
  if (query.categories.length) params.set("category", query.categories.join(","));
  if (query.sizes.length) params.set("size", query.sizes.join(","));
  if (query.colours.length) params.set("colour", query.colours.join(","));
  if (query.price) params.set("price", query.price);
  if (query.inStock) params.set("stock", "in");
  if (query.sort !== "featured") params.set("sort", query.sort);
  if (query.page > 1) params.set("page", String(query.page));
  return params.toString();
}

export const EMPTY_FILTERS: Omit<ListingQuery, "sort" | "page"> = {
  departments: [],
  categories: [],
  sizes: [],
  colours: [],
  price: null,
  inStock: false,
};

export function activeFilterCount(query: ListingQuery) {
  return (
    query.departments.length +
    query.categories.length +
    query.sizes.length +
    query.colours.length +
    (query.price ? 1 : 0) +
    (query.inStock ? 1 : 0)
  );
}

/* ------------------------------------------------------- filtering & sorting */

type FilterKey = "departments" | "categories" | "sizes" | "colours" | "price" | "inStock";

/** Applies every active filter except `skip` (used to count facet options). */
function matches(product: ProductSummary, query: ListingQuery, skip?: FilterKey) {
  if (skip !== "departments" && query.departments.length && !query.departments.includes(departmentOf(product))) return false;
  if (skip !== "categories" && query.categories.length && !query.categories.includes(typeOf(product))) return false;
  if (skip !== "sizes" && query.sizes.length && !product.sizes.some((size) => query.sizes.includes(size))) return false;
  if (skip !== "colours" && query.colours.length && !product.colours.some((c) => query.colours.includes(slugify(c.name)))) return false;
  if (skip !== "price" && query.price) {
    const range = PRICE_RANGES.find((r) => r.value === query.price)!;
    if (product.sellingPrice < range.min || product.sellingPrice > range.max) return false;
  }
  if (skip !== "inStock" && query.inStock && !isOrderable(product)) return false;
  return true;
}

const merchandisingScore = (product: ProductSummary) =>
  (product.flags.featured ? 4 : 0) + (product.flags.bestSeller ? 2 : 0) + (product.flags.trending ? 1 : 0);

/** Filters and sorts products. Items that can't be ordered always sink to the end. */
export function applyListingQuery(products: ProductSummary[], query: ListingQuery): ProductSummary[] {
  const compare: Record<SortValue, (a: ProductSummary, b: ProductSummary) => number> = {
    featured: (a, b) => merchandisingScore(b) - merchandisingScore(a),
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    "price-asc": (a, b) => a.sellingPrice - b.sellingPrice,
    "price-desc": (a, b) => b.sellingPrice - a.sellingPrice,
  };
  return products
    .filter((product) => matches(product, query))
    .sort((a, b) => Number(isOrderable(b)) - Number(isOrderable(a)) || compare[query.sort](a, b));
}

/* ------------------------------------------------------------------ facets */

/**
 * Facet options with counts. Each facet is counted against the products matching all
 * *other* filters, so picking "M" still shows how many "L" products there are.
 */
export function buildFacets(products: ProductSummary[], query: ListingQuery): ListingFacets {
  const pool = (skip: FilterKey) => products.filter((product) => matches(product, query, skip));

  const tally = (
    skip: FilterKey,
    keysOf: (product: ProductSummary) => { value: string; label: string; hex?: string }[],
    selected: string[],
  ): FacetOption[] => {
    const options = new Map<string, FacetOption>();
    // Collect every option from the full catalogue so options don't vanish when filtered to zero.
    for (const product of products) {
      for (const key of keysOf(product)) {
        if (!options.has(key.value)) options.set(key.value, { ...key, count: 0, selected: selected.includes(key.value) });
      }
    }
    for (const product of pool(skip)) {
      for (const value of new Set(keysOf(product).map((key) => key.value))) options.get(value)!.count += 1;
    }
    return [...options.values()];
  };

  // Departments are named as the admin's Categories name them (departmentName comes with the product).
  const departments = tally(
    "departments",
    (p) => [{ value: departmentOf(p), label: p.departmentName ?? departmentLabel(departmentOf(p)) }],
    query.departments,
  ).sort((a, b) => byDepartmentOrder(a.value, b.value));

  const categories = tally("categories", (p) => [{ value: typeOf(p), label: p.categoryName }], query.categories).sort((a, b) =>
    a.label.localeCompare(b.label),
  );

  const sizes = tally("sizes", (p) => p.sizes.map((size) => ({ value: size, label: size })), query.sizes).sort((a, b) =>
    compareSizes(a.value, b.value),
  );

  const colours = tally(
    "colours",
    (p) => p.colours.map((c) => ({ value: slugify(c.name), label: c.name, hex: c.hex })),
    query.colours,
  ).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const pricePool = pool("price");
  const prices = PRICE_RANGES.map((range) => ({
    value: range.value,
    label: range.label,
    count: pricePool.filter((p) => p.sellingPrice >= range.min && p.sellingPrice <= range.max).length,
    selected: query.price === range.value,
  }));

  return { departments, categories, sizes, colours, prices, inStockCount: pool("inStock").filter(isOrderable).length };
}
