import { z } from "zod";
import { slugify, type AdminProductSummary } from "./admin-products.js";
import type { MerchandisingFlag } from "./catalog.js";

/* ---------- Collections: groups of products for campaigns and seasons (New Arrivals, Sale…) ---------- */

/** The flags a collection can follow, with the names the admin shows for them. */
export const COLLECTION_FLAGS = [
  { flag: "newArrival", label: "New arrival" },
  { flag: "bestSeller", label: "Best seller" },
  { flag: "trending", label: "Trending" },
  { flag: "onSale", label: "On sale" },
  { flag: "featured", label: "Featured" },
] as const satisfies readonly { flag: MerchandisingFlag; label: string }[];

/**
 * Which products are in a collection:
 * - flag: every product with that flag ticked (in the product form), e.g. New arrival;
 * - tag: every product with that tag, e.g. "festive";
 * - manual: the products picked one by one, in the order picked.
 */
export type CollectionSource =
  | { kind: "flag"; flag: MerchandisingFlag }
  | { kind: "tag"; tag: string }
  | { kind: "manual"; productSlugs: string[] };

export type Collection = {
  /** The page's address, /collections/<slug>. Never changes, so links keep working after a rename. */
  slug: string;
  title: string;
  /** Shown at the top of the collection's page. */
  description: string;
  /** Hidden: its page is gone, and it isn't offered in the shop. */
  visible: boolean;
  source: CollectionSource;
};

/**
 * Admin list: each with how many products the shop shows in it now. A hand-picked collection
 * also lists its picked products (drafts and archived ones too), in order, for the picker.
 */
export type AdminCollection = Collection & { products: number; picked?: AdminProductSummary[] };

/** The starting collections, until the owner changes them in the admin. The shop's menu and home page link to these slugs. */
export const DEFAULT_COLLECTIONS: Collection[] = [
  {
    slug: "new-arrivals",
    title: "New Arrivals",
    description: "The latest pieces, added every week.",
    visible: true,
    source: { kind: "flag", flag: "newArrival" },
  },
  {
    slug: "best-sellers",
    title: "Best Sellers",
    description: "The pieces our customers come back for.",
    visible: true,
    source: { kind: "flag", flag: "bestSeller" },
  },
  {
    slug: "trending",
    title: "Trending Now",
    description: "What everyone in the valley is wearing this season.",
    visible: true,
    source: { kind: "flag", flag: "trending" },
  },
  {
    slug: "sale",
    title: "Sale",
    description: "Marked-down favourites, while sizes last.",
    visible: true,
    source: { kind: "flag", flag: "onSale" },
  },
  {
    slug: "festive",
    title: "The Festive Edit",
    description: "Kurtas, saris, shawls and satin for Dashain, Tihar and family gatherings.",
    visible: true,
    source: { kind: "tag", tag: "festive" },
  },
  {
    slug: "winter",
    title: "Winter Layers",
    description: "Puffers, fleece and knits for Kathmandu winters.",
    visible: true,
    source: { kind: "tag", tag: "winter" },
  },
];

/** The most products a hand-picked collection can hold. */
export const MAX_PICKED_PRODUCTS = 200;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A new collection's slug from its title, never one in `taken`. It doesn't change after that. */
export function newCollectionSlug(title: string, taken: ReadonlySet<string>): string {
  // "Owner's Picks" → "owners-picks", not "owner-s-picks".
  const base = slugify(title.replace(/['’]/g, "")).slice(0, 60).replace(/-+$/, "") || "collection";
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** The tags collections follow, for the product form's tag suggestions. */
export const collectionTagsOf = (collections: Collection[]) =>
  collections.flatMap((c) => (c.source.kind === "tag" ? [{ tag: c.source.tag, title: c.title }] : []));

/* ---------- Admin input ---------- */

const FLAG_VALUES = COLLECTION_FLAGS.map((f) => f.flag) as [MerchandisingFlag, ...MerchandisingFlag[]];

export const collectionSourceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("flag"), flag: z.enum(FLAG_VALUES, "Choose a flag") }),
  z.object({
    kind: z.literal("tag"),
    // The same shape as a product's tags, so they match.
    tag: z.string().trim().toLowerCase().min(1, "Enter a tag").max(40, "Keep the tag to 40 characters"),
  }),
  z.object({
    kind: z.literal("manual"),
    productSlugs: z
      .array(z.string().regex(SLUG, "Invalid product"))
      .max(MAX_PICKED_PRODUCTS, `A collection can hold up to ${MAX_PICKED_PRODUCTS} hand-picked products`)
      .refine((slugs) => new Set(slugs).size === slugs.length, "A product is picked twice"),
  }),
]);

/** POST /admin/collections and PUT /admin/collections/:slug. The slug is made from the title when it's added, then stays. */
export const collectionInputSchema = z.object({
  title: z.string().trim().min(1, "Enter a title").max(60, "Keep the title to 60 characters"),
  description: z.string().trim().max(300, "Keep the description to 300 characters").default(""),
  visible: z.boolean().default(true),
  source: collectionSourceSchema,
});
export type CollectionInput = z.input<typeof collectionInputSchema>;

/** PUT /admin/collections/order: every collection's slug, in the new order. */
export const reorderCollectionsSchema = z.object({
  order: z.array(z.string().regex(SLUG)).min(1).max(200),
});
export type ReorderCollectionsInput = z.input<typeof reorderCollectionsSchema>;
