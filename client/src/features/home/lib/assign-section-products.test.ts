import { describe, expect, it } from "vitest";
import type { MerchandisingFlag, ProductSummary } from "@/features/catalog/models/product.model";
import type { HeroSection, HomepageSection, OfferCarouselSection, ProductRailSection } from "../models/homepage.model";
import { assignSectionProducts, HERO_COLLAGE_SIZE, heroSlideKey } from "./assign-section-products";

function product(id: string, flags: MerchandisingFlag[]): ProductSummary {
  return {
    id,
    slug: id,
    sku: id,
    name: id,
    categorySlug: "women-shirts",
    categoryName: "Shirts",
    sellingPrice: 1000,
    images: [],
    colours: [],
    sizes: ["M"],
    variants: [],
    availability: "ACTIVE",
    source: "DEMO",
    flags: {
      newArrival: flags.includes("newArrival"),
      bestSeller: flags.includes("bestSeller"),
      trending: flags.includes("trending"),
      featured: flags.includes("featured"),
      onSale: flags.includes("onSale"),
    },
    tags: [],
    description: "",
    details: [],
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

const hero = (collageFlag: MerchandisingFlag): HeroSection => ({
  id: "hero",
  type: "hero",
  enabled: true,
  heading: "Heading",
  interval: 6,
  slides: [
    {
      id: "photo",
      tone: "inverse",
      eyebrow: "",
      title: "Photo slide",
      subtitle: "",
      primaryCta: { label: "Shop", href: "/shop" },
      visual: { kind: "photo", media: { alt: "" } },
    },
    {
      id: "new-in",
      tone: "surface",
      eyebrow: "",
      title: "Collage slide",
      subtitle: "",
      primaryCta: { label: "Shop", href: "/shop" },
      visual: { kind: "products", source: { kind: "flag", flag: collageFlag } },
    },
  ],
});

const rail = (id: string, flag: MerchandisingFlag, limit: number): ProductRailSection => ({
  id,
  type: "product-rail",
  enabled: true,
  heading: id,
  source: { kind: "flag", flag },
  limit,
  layout: "carousel",
});

const offers: OfferCarouselSection = {
  id: "offers",
  type: "offer-carousel",
  enabled: true,
  heading: "Offers",
  background: { url: "/x.jpg", alt: "" },
  source: { kind: "flag", flag: "onSale" },
  limit: 10,
};

const ids = (products: ProductSummary[] | undefined) => (products ?? []).map((p) => p.id);

describe("assignSectionProducts", () => {
  const newIn = Array.from({ length: 10 }, (_, i) => product(`new-${i + 1}`, ["newArrival"]));

  it("gives a hero collage the first products of its source, and the rows below skip them", () => {
    const sections: HomepageSection[] = [hero("newArrival"), rail("new-arrivals", "newArrival", 8)];
    const assigned = assignSectionProducts(sections, newIn);

    expect(ids(assigned[heroSlideKey("hero", "new-in")])).toEqual(["new-1", "new-2", "new-3"]);
    expect(ids(assigned["new-arrivals"])).toEqual(["new-4", "new-5", "new-6", "new-7", "new-8", "new-9", "new-10"]);
    // Photo slides take no products.
    expect(assigned[heroSlideKey("hero", "photo")]).toBeUndefined();
  });

  it("fills a collage with products shown above rather than leave a gap", () => {
    const catalog = [product("a", ["trending", "newArrival"]), product("b", ["trending", "newArrival"]), product("c", ["newArrival"])];
    const sections: HomepageSection[] = [rail("trending", "trending", 4), hero("trending")];
    const assigned = assignSectionProducts(sections, catalog);

    expect(ids(assigned.trending)).toEqual(["a", "b"]);
    // Only two trending products exist, both already shown: the collage repeats them (it can't reach three).
    expect(ids(assigned[heroSlideKey("hero", "new-in")])).toEqual(["a", "b"]);
    expect(HERO_COLLAGE_SIZE).toBe(3);
  });

  it("shows every offer even if a row above showed it, and later rows avoid offers", () => {
    const catalog = [product("sale-1", ["onSale", "newArrival"]), product("sale-2", ["onSale", "trending"]), product("t-1", ["trending"])];
    const sections: HomepageSection[] = [rail("new-arrivals", "newArrival", 8), offers, rail("trending", "trending", 1)];
    const assigned = assignSectionProducts(sections, catalog);

    expect(ids(assigned["new-arrivals"])).toEqual(["sale-1"]);
    expect(ids(assigned.offers)).toEqual(["sale-1", "sale-2"]);
    expect(ids(assigned.trending)).toEqual(["t-1"]);
  });
});
