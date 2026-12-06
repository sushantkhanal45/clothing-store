
import { z } from "zod";
import type { GarmentKind, MerchandisingFlag } from "./catalog.js";
import { linkSchema, optionalLinkSchema } from "./links.js";

const sectionTypes = [
  "hero",
  "category-tiles",
  "product-rail",
  "featured-collection",
  "campaign-banner",
  "shop-the-look",
  "instagram",
  "brand-story",
  "offer-carousel",
] as const;

const garmentKinds = [
  "tshirt",
  "shirt",
  "hoodie",
  "jacket",
  "dress",
  "kurta",
  "trousers",
  "skirt",
  "sneaker",
  "boot",
  "bag",
  "cap",
  "shawl",
] as const satisfies readonly GarmentKind[];

const merchandisingFlags = [
  "newArrival",
  "bestSeller",
  "trending",
  "featured",
  "onSale",
] as const satisfies readonly MerchandisingFlag[];

// Shared primitive schemas

const textSchema = z.string().trim().min(1).max(500);

const optionalTextSchema = z.string().max(500).optional();

const idSchema = z.string().trim().min(1).max(80);

const slugSchema = z.string().trim().min(1).max(120);

/** Where a button or tile leads: a page on this shop or a web link, never javascript: (links.ts). */
const hrefSchema = linkSchema;

const imageUrlSchema = z.string().trim().min(1).max(2048);

const colourSchema = z.string().trim().min(1).max(32);

const garmentKindSchema = z.enum(garmentKinds);

const merchandisingFlagSchema = z.enum(merchandisingFlags);

// Artwork fallback

const garmentArtSchema = z
  .object({
    kind: garmentKindSchema,
    colour: colourSchema,
    backdrop: colourSchema.optional(),
  })
  .strict();

// Campaign media

const campaignMediaSchema = z
  .object({
    desktopUrl: imageUrlSchema.optional(),
    mobileUrl: imageUrlSchema.optional(),
    alt: textSchema,
    // A CSS object-position such as "50% 24%" or "center top". Only those characters, so the
    // value can't carry other CSS into the page's inline style.
    focus: z
      .string()
      .trim()
      .max(100)
      .regex(/^[a-z0-9 .%-]*$/i, "Use a position such as 50% 30% or center top")
      .optional(),
    art: z.array(garmentArtSchema).max(12).optional(),
  })
  .strict();

// Links and product sources

const ctaSchema = z
  .object({
    label: textSchema,
    href: hrefSchema,
  })
  .strict();

const productSourceSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("flag"),
      flag: merchandisingFlagSchema,
    })
    .strict(),

  z
    .object({
      kind: z.literal("tag"),
      tag: textSchema,
    })
    .strict(),

  z
    .object({
      kind: z.literal("collection"),
      collectionSlug: slugSchema,
    })
    .strict(),

  z
    .object({
      kind: z.literal("manual"),
      productSlugs: z.array(slugSchema).min(1).max(50),
    })
    .strict(),
]);

// Hero section

const heroVisualSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("photo"),
      media: campaignMediaSchema,
    })
    .strict(),

  z
    .object({
      kind: z.literal("products"),
      source: productSourceSchema,
    })
    .strict(),
]);

const heroSlideSchema = z
  .object({
    id: idSchema,
    eyebrow: textSchema,
    title: textSchema,
    subtitle: textSchema,
    primaryCta: ctaSchema,
    secondaryCta: ctaSchema.optional(),
    visual: heroVisualSchema,
    tone: z.enum(["editorial", "inverse", "surface"]),
    spotlightProductSlug: slugSchema.optional(),
  })
  .strict();

const heroSectionSchema = z
  .object({
    id: idSchema,
    type: z.literal("hero"),
    enabled: z.boolean(),
    heading: textSchema,
    interval: z.number().int().min(2).max(60),
    slides: z.array(heroSlideSchema).min(1).max(10),
  })
  .strict();

// Category tiles

/**
 * A department or category (admin › Categories). The shop shows its current name, photo and
 * page, and leaves the tile out while it's hidden or has no products.
 */
const categoryTileSchema = z
  .object({
    category: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Choose a category"),
  })
  .strict();

/** A tile with its own name, link and photo, as homepages saved before category photos have. */
const linkTileSchema = z
  .object({
    label: textSchema,
    href: hrefSchema,
    image: imageUrlSchema.optional(),
    art: garmentArtSchema.extend({
      backdrop: colourSchema,
    }).optional(),
  })
  .strict();

const categoryTilesSectionSchema = z
  .object({
    id: idSchema,
    type: z.literal("category-tiles"),
    enabled: z.boolean(),
    heading: textSchema,
    viewAll: ctaSchema.optional(),
    tiles: z
      .array(z.union([categoryTileSchema, linkTileSchema]))
      .min(1, "Add at least one category")
      .max(20, "Up to 20 categories"),
  })
  .strict();

/**
 * The department or category a tile opens: its `category`, or the /categories/… page an older
 * link tile points to. Null for a link anywhere else.
 */
export function tileCategory(
  tile: { category: string } | { href: string },
): string | null {
  if ("category" in tile) return tile.category;
  return /^\/categories\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(tile.href)?.[1] ?? null;
}

// Product rail

const productRailSectionSchema = z
  .object({
    id: idSchema,
    type: z.literal("product-rail"),
    enabled: z.boolean(),
    heading: textSchema,
    eyebrow: optionalTextSchema,
    source: productSourceSchema,
    limit: z.number().int().min(1).max(50),
    layout: z.enum(["grid", "carousel"]),
    viewAll: ctaSchema.optional(),
    badge: optionalTextSchema,
  })
  .strict();

// Featured collection

const featuredCollectionSectionSchema = z
  .object({
    id: idSchema,
    type: z.literal("featured-collection"),
    enabled: z.boolean(),
    eyebrow: textSchema,
    heading: textSchema,
    body: textSchema,
    cta: ctaSchema,
    media: campaignMediaSchema,
    source: productSourceSchema,
    limit: z.number().int().min(1).max(20),
  })
  .strict();

// Campaign banner

const campaignBannerSectionSchema = z
  .object({
    id: idSchema,
    type: z.literal("campaign-banner"),
    enabled: z.boolean(),
    eyebrow: textSchema,
    heading: textSchema,
    body: textSchema,
    cta: ctaSchema,
    label: optionalTextSchema,
    media: campaignMediaSchema,
    tone: z.enum(["editorial", "inverse"]),
  })
  .strict();

// Shop the look

const shopTheLookItemSchema = z
  .object({
    productSlug: slugSchema,
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
  })
  .strict();

const shopTheLookSectionSchema = z
  .object({
    id: idSchema,
    type: z.literal("shop-the-look"),
    enabled: z.boolean(),
    eyebrow: textSchema,
    heading: textSchema,
    media: campaignMediaSchema,
    items: z.array(shopTheLookItemSchema).min(1).max(30),
  })
  .strict();

// Instagram

const instagramPostSchema = z
  .object({
    href: optionalLinkSchema,
    alt: textSchema,
    image: imageUrlSchema.optional(),
    art: garmentArtSchema.extend({
      backdrop: colourSchema,
    }).optional(),
  })
  .strict();

const instagramSectionSchema = z
  .object({
    id: idSchema,
    type: z.literal("instagram"),
    enabled: z.boolean(),
    heading: textSchema,
    profileUrl: optionalLinkSchema,
    posts: z.array(instagramPostSchema).max(30),
  })
  .strict();

// Brand story

const brandStorySectionSchema = z
  .object({
    id: idSchema,
    type: z.literal("brand-story"),
    enabled: z.boolean(),
    eyebrow: textSchema,
    heading: textSchema,
    body: textSchema,
    cta: ctaSchema.optional(),
  })
  .strict();

// Offer carousel

const offerCarouselSectionSchema = z
  .object({
    id: idSchema,
    type: z.literal("offer-carousel"),
    enabled: z.boolean(),
    eyebrow: optionalTextSchema,
    heading: textSchema,
    subheading: optionalTextSchema,
    background: z
      .object({
        url: imageUrlSchema,
        alt: textSchema,
      })
      .strict(),
    source: productSourceSchema,
    limit: z.number().int().min(1).max(50),
    viewAll: ctaSchema.optional(),
    departmentFilter: z.boolean().optional(),
  })
  .strict();

// All supported homepage sections

export const homepageSectionSchema = z.discriminatedUnion("type", [
  heroSectionSchema,
  categoryTilesSectionSchema,
  productRailSectionSchema,
  featuredCollectionSectionSchema,
  campaignBannerSectionSchema,
  shopTheLookSectionSchema,
  instagramSectionSchema,
  brandStorySectionSchema,
  offerCarouselSectionSchema,
]);

// Complete homepage configuration

export const homepageConfigurationSchema = z
  .object({
    sections: z.array(homepageSectionSchema).min(1).max(30),
  })
  .strict()
  .superRefine((configuration, context) => {
    const ids = configuration.sections.map((section) => section.id);

    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: "custom",
        path: ["sections"],
        message: "Section IDs must be unique",
      });
    }
  });

export type HomepageConfigurationInput =
  z.input<typeof homepageConfigurationSchema>;

export type HomepageConfiguration =
  z.output<typeof homepageConfigurationSchema>;
