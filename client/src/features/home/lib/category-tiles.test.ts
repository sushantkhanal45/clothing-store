import { DEFAULT_CATEGORIES, type Department } from "@clothing-store/shared";
import { describe, expect, it } from "vitest";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import type { CategoryTilesSection } from "../models/homepage.model";
import { assignCategoryTiles } from "./category-tiles";

function product(id: string, categorySlug: string, url?: string): ProductSummary {
  return {
    id,
    slug: id,
    sku: id,
    name: id,
    categorySlug,
    categoryName: categorySlug,
    sellingPrice: 1000,
    images: [{ url, alt: id, art: { kind: "tshirt", colour: "#223344" } }],
    colours: [],
    sizes: ["M"],
    variants: [],
    availability: "ACTIVE",
    source: "CLIENT",
    flags: { newArrival: false, bestSeller: false, trending: false, featured: false, onSale: false },
    tags: [],
    description: "",
    details: [],
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

const section = (tiles: CategoryTilesSection["tiles"]): CategoryTilesSection => ({
  id: "categories",
  type: "category-tiles",
  enabled: true,
  heading: "Shop by category",
  tiles,
});

/** Women (with its starting photo) and Men, renamed and without a photo; Men › Shorts hidden; Kids hidden. */
const departments: Department[] = DEFAULT_CATEGORIES.map((department) =>
  department.slug === "men"
    ? { ...department, name: "Menswear", image: "", children: department.children.map((c) => ({ ...c, visible: c.slug !== "men-shorts" })) }
    : department.slug === "kids"
      ? { ...department, visible: false }
      : department,
);

const catalog = [
  product("tee", "men-t-shirts"),
  product("shirt", "men-shirts", "https://example.com/shirt.jpg"),
  product("shorts", "men-shorts", "https://example.com/shorts.jpg"),
  product("kurta", "women-ethnic-wear", "/images/products/chikankari-cotton-kurta.jpg"),
  product("trousers", "women-trousers", "/images/products/pleated-wide-leg-trousers.jpg"),
  product("kids-tee", "kids-boys", "https://example.com/kids.jpg"),
];

const tilesFor = (tiles: CategoryTilesSection["tiles"], products = catalog) => assignCategoryTiles([section(tiles)], departments, products).categories;

describe("assignCategoryTiles", () => {
  it("shows each category's current name, page and photo", () => {
    expect(tilesFor([{ category: "women" }, { category: "women-ethnic-wear" }])).toEqual([
      { label: "Women", href: "/categories/women", image: "/images/products/pleated-wide-leg-trousers.jpg", art: expect.any(Object) },
      { label: "Ethnic Wear", href: "/categories/women-ethnic-wear", image: "/images/lifestyle/bridal-lehenga.jpg", art: expect.any(Object) },
    ]);
  });

  it("uses the cover photo of a product in it when the category has none", () => {
    // The tee has no photo, so the shirt's is used.
    expect(tilesFor([{ category: "men" }])).toEqual([{ label: "Menswear", href: "/categories/men", image: "https://example.com/shirt.jpg", art: expect.any(Object) }]);
    // No product has a photo: the drawing of the first one.
    expect(tilesFor([{ category: "men" }], [product("tee", "men-t-shirts")])).toEqual([
      { label: "Menswear", href: "/categories/men", image: undefined, art: { kind: "tshirt", colour: "#223344" } },
    ]);
  });

  it("leaves out hidden, deleted and empty categories, and repeats", () => {
    expect(tilesFor([{ category: "kids" }, { category: "kids-boys" }, { category: "men-shorts" }, { category: "women-sarees" }, { category: "footwear" }])).toEqual([]);
    expect(tilesFor([{ category: "men" }, { category: "men" }]).map((tile) => tile.label)).toEqual(["Menswear"]);
  });

  it("keeps older tiles: a category page follows its category, any other link stays as it is", () => {
    const sale = { label: "Sale", href: "/collections/sale", image: "https://example.com/sale.jpg" };
    expect(tilesFor([{ label: "Men", href: "/categories/men", image: "/images/products/gloss-puffer-jacket.jpg" }, sale])).toEqual([
      { label: "Menswear", href: "/categories/men", image: "https://example.com/shirt.jpg", art: expect.any(Object) },
      sale,
    ]);
    expect(tilesFor([{ label: "Kids", href: "/categories/kids" }])).toEqual([]);
  });

  it("only answers for Shop by category sections", () => {
    expect(assignCategoryTiles([{ id: "story", type: "brand-story", enabled: true, eyebrow: "", heading: "", body: "" }], departments, catalog)).toEqual({});
  });
});
