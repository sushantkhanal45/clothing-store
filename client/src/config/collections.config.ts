import "server-only";
import type { ProductSource } from "@/features/home/models/homepage.model";

/**
 * CLIENT SETTINGS: collections (separate from categories).
 * Each collection picks products by merchandising flag, tag or a hand-picked list.
 * The slug is the URL: /collections/<slug>.
 */
export type CollectionConfig = {
  slug: string;
  title: string;
  description: string;
  source: ProductSource;
};

export const collectionsConfig: CollectionConfig[] = [
  {
    slug: "new-arrivals",
    title: "New Arrivals",
    description: "The latest pieces, added every week.",
    source: { kind: "flag", flag: "newArrival" },
  },
  {
    slug: "best-sellers",
    title: "Best Sellers",
    description: "The pieces our customers come back for.",
    source: { kind: "flag", flag: "bestSeller" },
  },
  {
    slug: "trending",
    title: "Trending Now",
    description: "What everyone in the valley is wearing this season.",
    source: { kind: "flag", flag: "trending" },
  },
  {
    slug: "sale",
    title: "Sale",
    description: "Marked-down favourites, while sizes last.",
    source: { kind: "flag", flag: "onSale" },
  },
  {
    slug: "festive",
    title: "The Festive Edit",
    description: "Kurtas, saris, shawls and satin for Dashain, Tihar and family gatherings.",
    source: { kind: "tag", tag: "festive" },
  },
  {
    slug: "winter",
    title: "Winter Layers",
    description: "Puffers, fleece and knits for Kathmandu winters.",
    source: { kind: "tag", tag: "winter" },
  },
];
