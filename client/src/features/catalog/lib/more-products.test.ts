import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_SIZE, type ListingScope } from "../models/listing.model";
import type { ProductSummary } from "../models/product.model";
import { applyListingQuery, applyScope, parseListingQuery } from "./listing";
import { moreProductsUrl, type MoreProducts } from "./more-products";

const data = vi.hoisted(() => ({ products: [] as unknown[], down: false }));
vi.mock("@/features/catalog/services/catalog.service", () => ({
  getCatalog: async () => {
    if (data.down) throw new Error("API down");
    return data.products;
  },
}));
// The lists the shop has, as their pages work them out (browse.service).
vi.mock("@/features/catalog/services/browse.service", () => ({
  getCategoryPage: async (slug: string) =>
    ({ women: { scope: { kind: "department", department: "women" } }, "men-shirts": { scope: { kind: "category", categorySlug: "men-shirts" } } })[slug] ?? null,
  getCollectionPage: async (slug: string) => (slug === "sale" ? { scope: { kind: "source", source: { kind: "flag", flag: "onSale" } } } : null),
}));

const { GET } = await import("@/app/(store)/shop/more/route");

const CATEGORIES = [
  ["women-dresses", "Dresses"],
  ["men-shirts", "Shirts"],
  ["kids-tees", "Tees"],
] as const;

function product(i: number): ProductSummary {
  const [categorySlug, categoryName] = CATEGORIES[i % CATEGORIES.length]!;
  return {
    id: `p${i}`,
    slug: `product-${i}`,
    sku: `SKU-${i}`,
    name: `Product ${i}`,
    categorySlug,
    categoryName,
    sellingPrice: 500 + ((i * 37) % 5000),
    images: [{ url: `/images/products/p${i}.jpg`, alt: `Product ${i}` }],
    colours: [{ name: "Black", hex: "#000000" }],
    sizes: i % 2 ? ["M"] : ["S"],
    variants: [],
    availability: "ACTIVE",
    source: "DEMO",
    flags: { newArrival: false, bestSeller: i % 7 === 0, trending: false, featured: false, onSale: i % 5 === 0 },
    tags: [],
    description: `All about product ${i}.`,
    specs: [{ label: "Material", value: "Cotton" }],
    details: ["Machine wash"],
    createdAt: new Date(Date.UTC(2026, 0, 1) + i * 3_600_000).toISOString(),
  };
}

const COUNT = 530;
const get = (listHref: string) => GET(new NextRequest(`http://localhost${moreProductsUrl(listHref)}`));
const read = async (response: Response) => (await response.json()) as MoreProducts;
const ids = (products: { id: string }[]) => products.map((p) => p.id);

/** The list as its page draws it, for comparison. */
const list = (scope: ListingScope, params: Record<string, string> = {}) =>
  applyListingQuery(applyScope(data.products as ProductSummary[], scope), parseListingQuery(params));
const pageOf = (products: ProductSummary[], page: number) => ids(products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));

beforeEach(() => {
  data.products = Array.from({ length: COUNT }, (_, i) => product(i + 1));
  data.down = false;
});

describe("GET /shop/more", () => {
  it("answers one page of the list, in the page's order, however far it goes", async () => {
    const all = list({ kind: "all" });
    // Page 11 and on were out of reach before: the list stopped at 10 pages.
    for (const page of [2, 11, 22]) {
      const response = await get(`/shop?page=${page}`);
      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe("private, max-age=30");
      const { products, total } = await read(response);
      expect(total).toBe(COUNT);
      expect(ids(products)).toEqual(pageOf(all, page));
    }
    // The last page has what's left, and after it there's nothing.
    expect((await read(await get("/shop?page=23"))).products).toHaveLength(COUNT - 22 * PAGE_SIZE);
    expect((await read(await get("/shop?page=24"))).products).toEqual([]);
  });

  it("keeps the list's filters and sort", async () => {
    const { products, total } = await read(await get("/shop?size=M&sort=price-asc&page=3"));
    const filtered = list({ kind: "all" }, { size: "M", sort: "price-asc" });
    expect(total).toBe(filtered.length);
    expect(ids(products)).toEqual(pageOf(filtered, 3));
  });

  it("works out categories, collections and searches as their pages do", async () => {
    const cases: [string, ListingScope, Record<string, string>?][] = [
      ["/categories/women?page=2", { kind: "department", department: "women" }],
      ["/categories/men-shirts?page=2", { kind: "category", categorySlug: "men-shirts" }],
      ["/collections/sale?page=2", { kind: "source", source: { kind: "flag", flag: "onSale" } }],
      ["/search?q=product&sort=newest&page=2", { kind: "search", query: "product" }, { sort: "newest" }],
    ];
    for (const [href, scope, params] of cases) {
      const { products, total } = await read(await get(href));
      const expected = list(scope, params);
      expect(total, href).toBe(expected.length);
      expect(ids(products), href).toEqual(pageOf(expected, 2));
      expect(products.length, href).toBeGreaterThan(0);
    }
  });

  it("answers 404 for a list the shop doesn't have", async () => {
    for (const href of ["/categories/nope?page=2", "/collections/nope?page=2", "/search?page=2", "/admin/products?page=2", "?page=2"]) {
      const response = await get(href);
      expect(response.status, href).toBe(404);
      expect((await response.json()).error.code).toBe("LIST_NOT_FOUND");
    }
  });

  it("refuses a page that isn't one", async () => {
    for (const page of ["0", "-1", "abc", "2.5", ""]) {
      expect((await get(`/shop?page=${page}`)).status, page).toBe(400);
    }
    expect((await GET(new NextRequest("http://localhost/shop/more?from=%2Fshop"))).status).toBe(400);
  });

  it("sends only what a card shows", async () => {
    const [first] = (await read(await get("/shop?page=2"))).products;
    expect(Object.keys(first!).sort()).toEqual(
      ["availability", "colours", "flags", "id", "images", "name", "sellingPrice", "sizes", "slug", "variants"].sort(),
    );
  });

  it("says so when the catalogue can't be loaded", async () => {
    data.down = true;
    const response = await get("/shop?page=2");
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});

describe("moreProductsUrl", () => {
  it("carries the list's path, filters and page, and a search's words", () => {
    expect(moreProductsUrl("/categories/women?size=M&page=11")).toBe("/shop/more?size=M&page=11&from=%2Fcategories%2Fwomen");
    expect(moreProductsUrl("/search?q=red+dress&page=2")).toBe("/shop/more?q=red+dress&page=2&from=%2Fsearch");
  });
});
