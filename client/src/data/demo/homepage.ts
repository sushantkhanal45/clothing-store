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
  ],
};
