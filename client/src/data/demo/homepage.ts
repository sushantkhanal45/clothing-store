import "server-only";
import type { HomepageConfiguration } from "@/features/home/models/homepage.model";

/** Demo homepage configuration. Super Admin will edit this in the Homepage Builder (Phase 6). */
export const demoHomepage: HomepageConfiguration = {
  sections: [
    {
      id: "hero",
      type: "hero",
      enabled: true,
      tone: "editorial",
      eyebrow: "Winter 2026 Collection",
      title: "Layers for the valley cold",
      subtitle: "Soft knits, linen and wool blends, cut for Kathmandu winters. New pieces every week.",
      primaryCta: { label: "Shop new arrivals", href: "/collections/new-arrivals" },
      secondaryCta: { label: "Explore women", href: "/categories/women" },
      media: {
        alt: "Winter collection: cocoa knit dress, olive utility jacket and oat hoodie",
        art: [
          { kind: "dress", colour: "#E9DCCB" },
          { kind: "jacket", colour: "#191919" },
          { kind: "hoodie", colour: "#C9A487" },
        ],
      },
      spotlightProductId: "p05",
    },
    {
      id: "categories",
      type: "category-tiles",
      enabled: true,
      heading: "Shop by category",
      tiles: [
        { label: "Women", href: "/categories/women", art: { kind: "dress", colour: "#7A563F", backdrop: "#EFE7E0" } },
        { label: "Men", href: "/categories/men", art: { kind: "shirt", colour: "#2F3E5C", backdrop: "#E7EAEF" } },
        { label: "Ethnic Wear", href: "/categories/women-ethnic-wear", art: { kind: "kurta", colour: "#6E2633", backdrop: "#F1E5E4" } },
        { label: "Kids", href: "/categories/kids", art: { kind: "tshirt", colour: "#9CC3DD", backdrop: "#EAF2F7" } },
        { label: "Footwear", href: "/categories/footwear", art: { kind: "sneaker", colour: "#191919", backdrop: "#ECEAE6" } },
        { label: "Accessories", href: "/categories/accessories", art: { kind: "bag", colour: "#B07A4E", backdrop: "#F5ECE2" } },
      ],
    },
  ],
};
