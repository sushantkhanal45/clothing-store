import type { GarmentKind, MerchandisingFlag } from "@/features/catalog/models/product.model";

/**
 * Homepage configuration (HomepageConfiguration model).
 * Super Admin toggles, reorders and edits these sections; the storefront renders
 * only enabled ones, in order. Nothing promotional is hardcoded in components.
 */

export type CampaignMedia = {
  /** Photos (paths from IMAGES in src/constants/images.ts). A mobile crop is optional. */
  desktopUrl?: string;
  mobileUrl?: string;
  alt: string;
  /** Which part of the photo to keep when it's cropped, as a CSS object-position, e.g. "50% 25%" (default: the centre). */
  focus?: string;
  /** Demo fallback composition when no banner has been uploaded. */
  art?: { kind: GarmentKind; colour: string }[];
};

export type Cta = { label: string; href: string };

export type ProductSource =
  | { kind: "flag"; flag: MerchandisingFlag }
  | { kind: "tag"; tag: string }
  | { kind: "collection"; collectionSlug: string }
  | { kind: "manual"; productSlugs: string[] };

type SectionBase = { id: string; enabled: boolean };

/** What a hero slide shows beside its copy: a campaign photo, or a collage of three products. */
export type HeroVisual = { kind: "photo"; media: CampaignMedia } | { kind: "products"; source: ProductSource };

export type HeroSlide = {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  primaryCta: Cta;
  secondaryCta?: Cta;
  visual: HeroVisual;
  tone: "editorial" | "inverse" | "surface";
  /** Small shoppable tag on a photo. */
  spotlightProductSlug?: string;
};

/** The carousel at the top of the homepage. Slides change by themselves every `interval` seconds (people can pause). */
export type HeroSection = SectionBase & {
  type: "hero";
  /** The page's main heading, for screen readers and search engines. Each slide's title is shown big. */
  heading: string;
  interval: number;
  slides: HeroSlide[];
};

/** A Shop by category tile as the shop shows it: `image` when set, otherwise the drawn `art`. */
export type CategoryTile = { label: string; href: string; image?: string; art?: { kind: GarmentKind; colour: string; backdrop?: string } };

/** A tile with its own name, link and photo, as homepages saved before category photos have. */
export type LinkTile = { label: string; href: string; image?: string; art?: { kind: GarmentKind; colour: string; backdrop: string } };

export type CategoryTilesSection = SectionBase & {
  type: "category-tiles";
  heading: string;
  viewAll?: Cta;
  /**
   * Departments and categories (admin › Categories), in order. Each tile shows the category's
   * current name and photo, and is left out while it's hidden or empty (see assignCategoryTiles).
   * Homepages saved before category photos have tiles with their own name, link and photo.
   */
  tiles: ({ category: string } | LinkTile)[];
};

export type ProductRailSection = SectionBase & {
  type: "product-rail";
  heading: string;
  eyebrow?: string;
  source: ProductSource;
  limit: number;
  layout: "grid" | "carousel";
  viewAll?: Cta;
  /** Optional promo label beside the heading, e.g. "Up to 25% off". */
  badge?: string;
};

export type FeaturedCollectionSection = SectionBase & {
  type: "featured-collection";
  eyebrow: string;
  heading: string;
  body: string;
  cta: Cta;
  media: CampaignMedia;
  source: ProductSource;
  limit: number;
};

export type CampaignBannerSection = SectionBase & {
  type: "campaign-banner";
  eyebrow: string;
  heading: string;
  body: string;
  cta: Cta;
  label?: string;
  media: CampaignMedia;
  tone: "editorial" | "inverse";
};

export type ShopTheLookSection = SectionBase & {
  type: "shop-the-look";
  eyebrow: string;
  heading: string;
  media: CampaignMedia;
  /** Hotspot positions are percentages of the visual. */
  items: { productSlug: string; x: number; y: number }[];
};

export type InstagramSection = SectionBase & {
  type: "instagram";
  heading: string;
  /** Link for "Follow us" and every post. */
  profileUrl: string;
  /** Each post shows `image` when set, otherwise the drawn `art`. */
  posts: { href: string; alt: string; image?: string; art?: { kind: GarmentKind; colour: string; backdrop: string } }[];
};

/**
 * Offers showcase: product images (no card frames) glide right to left across a
 * full-width scenic photo. Each product opens its product page. Shows every matching product (it isn't
 * de-duplicated against sections above, so an offers strip never looks empty).
 */
export type OfferCarouselSection = SectionBase & {
  type: "offer-carousel";
  eyebrow?: string;
  heading: string;
  subheading?: string;
  /** Wide background photo (path from IMAGES). Text sits on a dark gradient over it. */
  background: { url: string; alt: string };
  source: ProductSource;
  limit: number;
  viewAll?: Cta;
  /** Chips above the strip (All, Women, Men…) so shoppers can show one department's deals. */
  departmentFilter?: boolean;
};

export type BrandStorySection = SectionBase & {
  type: "brand-story";
  eyebrow: string;
  heading: string;
  body: string;
  cta?: Cta;
};

export type HomepageSection =
  | HeroSection
  | CategoryTilesSection
  | ProductRailSection
  | FeaturedCollectionSection
  | CampaignBannerSection
  | ShopTheLookSection
  | InstagramSection
  | BrandStorySection
  | OfferCarouselSection;

export type HomepageConfiguration = {
  sections: HomepageSection[];
};
