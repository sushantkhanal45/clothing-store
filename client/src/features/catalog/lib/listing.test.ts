import { describe, expect, it } from "vitest";
import type { ProductAvailability, ProductSummary } from "../models/product.model";
import { MAX_PAGE_ON_LOAD } from "../models/listing.model";
import { applyListingQuery, buildFacets, parseListingQuery, serializeListingQuery } from "./listing";

function product(
  id: string,
  overrides: {
    category: [slug: string, name: string];
    price: number;
    sizes?: string[];
    colours?: string[];
    availability?: ProductAvailability;
    featured?: boolean;
    createdAt?: string;
  },
): ProductSummary {
  return {
    id,
    slug: id,
    sku: id,
    name: id,
    categorySlug: overrides.category[0],
    categoryName: overrides.category[1],
    sellingPrice: overrides.price,
    images: [],
    colours: (overrides.colours ?? ["Black"]).map((name) => ({ name, hex: "#000000" })),
    sizes: overrides.sizes ?? ["M"],
    variants: [],
    availability: overrides.availability ?? "ACTIVE",
    source: "DEMO",
    flags: { newArrival: false, bestSeller: false, trending: false, featured: overrides.featured ?? false, onSale: false },
    tags: [],
    description: "",
    details: [],
    createdAt: overrides.createdAt ?? "2026-01-01T00:00:00.000Z",
  };
}

const catalog = [
  product("womens-shirt", { category: ["women-shirts", "Shirts"], price: 2400, sizes: ["S", "M"], colours: ["White", "Light Wash"] }),
  product("mens-shirt", { category: ["men-shirts", "Shirts"], price: 3200, sizes: ["M", "L"], colours: ["Black"], featured: true }),
  product("sneaker", { category: ["footwear-sneakers", "Sneakers"], price: 4500, sizes: ["40", "41"], colours: ["White"], createdAt: "2026-11-20T00:00:00.000Z" }),
  product("cap", { category: ["accessories-caps", "Caps"], price: 850, sizes: ["One Size"], colours: ["Black"] }),
  product("boots", { category: ["footwear-boots", "Boots"], price: 6200, sizes: ["41"], colours: ["Black"], availability: "COMING_SOON" }),
];

const ids = (products: ProductSummary[]) => products.map((p) => p.id);

describe("parseListingQuery / serializeListingQuery", () => {
  it("round-trips a query through the URL", () => {
    const query = parseListingQuery({ department: "women,men", size: "M", colour: "Light Wash", price: "1500-3000", stock: "in", sort: "price-asc", page: "3" });
    expect(query).toEqual({
      departments: ["women", "men"],
      categories: [],
      sizes: ["M"],
      colours: ["light-wash"],
      price: "1500-3000",
      inStock: true,
      sort: "price-asc",
      page: 3,
    });
    expect(parseListingQuery(Object.fromEntries(new URLSearchParams(serializeListingQuery(query))))).toEqual(query);
  });

  it("ignores unknown values and omits defaults", () => {
    const query = parseListingQuery({ sort: "cheapest", price: "free", stock: "yes" });
    expect(query.sort).toBe("featured");
    expect(query.price).toBeNull();
    expect(query.inStock).toBe(false);
    expect(serializeListingQuery(query)).toBe("");
  });

  it("reads the page number, treating anything odd as page 1", () => {
    const page = (value?: string) => parseListingQuery({ page: value }).page;
    expect(page(undefined)).toBe(1);
    expect(page("2")).toBe(2);
    for (const odd of ["0", "-1", "abc", "2.5", "1e3", " ", ""]) expect(page(odd)).toBe(1);
    expect(page("999999")).toBe(MAX_PAGE_ON_LOAD); // a page load draws at most this many; Load more goes on
    expect(page("12345678")).toBe(1); // absurdly long: not a page anyone was sent to
  });

  it("leaves page 1 out of the URL and keeps later pages", () => {
    const base = parseListingQuery({ sort: "newest" });
    expect(serializeListingQuery({ ...base, page: 1 })).toBe("sort=newest");
    expect(serializeListingQuery({ ...base, page: 4 })).toBe("sort=newest&page=4");
  });
});

describe("applyListingQuery", () => {
  const base = parseListingQuery({});

  it("filters by department, category type, size, colour, price and stock", () => {
    expect(ids(applyListingQuery(catalog, { ...base, departments: ["footwear"] }))).toEqual(["sneaker", "boots"]);
    expect(ids(applyListingQuery(catalog, { ...base, categories: ["shirts"] })).sort()).toEqual(["mens-shirt", "womens-shirt"]);
    expect(ids(applyListingQuery(catalog, { ...base, sizes: ["L", "41"] })).sort()).toEqual(["boots", "mens-shirt", "sneaker"]);
    expect(ids(applyListingQuery(catalog, { ...base, colours: ["light-wash"] }))).toEqual(["womens-shirt"]);
    expect(ids(applyListingQuery(catalog, { ...base, price: "under-1500" }))).toEqual(["cap"]);
    expect(ids(applyListingQuery(catalog, { ...base, inStock: true }))).not.toContain("boots");
  });

  it("combines filters with AND across groups and OR within a group", () => {
    const result = applyListingQuery(catalog, { ...base, departments: ["women", "men"], colours: ["black"] });
    expect(ids(result)).toEqual(["mens-shirt"]);
  });

  it("sorts, keeping products that can't be ordered at the end", () => {
    expect(ids(applyListingQuery(catalog, { ...base, sort: "price-desc" }))).toEqual(["sneaker", "mens-shirt", "womens-shirt", "cap", "boots"]);
    expect(ids(applyListingQuery(catalog, { ...base, sort: "price-asc" }))[0]).toBe("cap");
    expect(ids(applyListingQuery(catalog, { ...base, sort: "newest" }))[0]).toBe("sneaker");
    expect(ids(applyListingQuery(catalog, { ...base, sort: "featured" }))[0]).toBe("mens-shirt");
  });
});

describe("buildFacets", () => {
  it("counts each facet against the other active filters", () => {
    const facets = buildFacets(catalog, parseListingQuery({ size: "M" }));
    // Size facet ignores the size filter itself, so other sizes keep their counts.
    expect(facets.sizes.find((s) => s.value === "L")?.count).toBe(1);
    expect(facets.sizes.find((s) => s.value === "M")).toMatchObject({ count: 2, selected: true });
    // Other facets are narrowed by the size filter: only the two shirts are size M.
    expect(facets.departments.find((d) => d.value === "footwear")?.count).toBe(0);
    expect(facets.categories.find((c) => c.value === "shirts")?.count).toBe(2);
  });

  it("orders sizes naturally and keeps zero-count options visible", () => {
    const facets = buildFacets(catalog, parseListingQuery({ department: "accessories" }));
    expect(facets.sizes.map((s) => s.value)).toEqual(["S", "M", "L", "40", "41", "One Size"]);
    expect(facets.sizes.find((s) => s.value === "40")?.count).toBe(0);
    expect(facets.inStockCount).toBe(1);
  });
});
