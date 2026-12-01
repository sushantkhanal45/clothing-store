/**
 * Catalogue types: the product shape the API returns and the storefront renders.
 * The server builds these from its Mongoose Product model (variants are embedded).
 */

export type ProductAvailability = "ACTIVE" | "OUT_OF_STOCK" | "COMING_SOON" | "DRAFT" | "ARCHIVED";
export type ProductSource = "DEMO" | "CLIENT" | "INTERNAL";

/** Independent merchandising flags; a product may carry several. Separate from availability. */
export type MerchandisingFlags = {
  newArrival: boolean;
  bestSeller: boolean;
  trending: boolean;
  featured: boolean;
  onSale: boolean;
};
export type MerchandisingFlag = keyof MerchandisingFlags;

export type ProductColour = { name: string; hex: string };

/** Garment silhouettes used for demo artwork until real photography is uploaded. */
export type GarmentKind =
  | "tshirt"
  | "shirt"
  | "hoodie"
  | "jacket"
  | "dress"
  | "kurta"
  | "trousers"
  | "skirt"
  | "sneaker"
  | "boot"
  | "bag"
  | "cap"
  | "shawl";

/**
 * A product image. `url` points at Cloudinary for real catalogues.
 * Demo products have no photography, so `art` describes a generated placeholder instead.
 */
export type ProductImage = {
  url?: string;
  alt: string;
  art?: { kind: GarmentKind; colour: string; backdrop?: string; view?: "front" | "back" };
};

export type ProductVariant = {
  id: string;
  sku: string;
  size: string;
  colour: string;
  stock: number;
  /** Optional override; falls back to the product price. */
  price?: number;
};

export type ProductSummary = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand?: string;
  categorySlug: string;
  categoryName: string;
  sellingPrice: number;
  originalPrice?: number;
  images: ProductImage[];
  colours: ProductColour[];
  sizes: string[];
  variants: ProductVariant[];
  availability: ProductAvailability;
  source: ProductSource;
  flags: MerchandisingFlags;
  tags: string[];
  /** Optional Instagram/Facebook video showing every colour. Photos show the first colour only. */
  colourVideoUrl?: string;
  /** Product page copy. */
  description: string;
  /** Short bullet points: fabric, fit, care. */
  details: string[];
  /** ISO date the product was published; drives "Newest" sorting. */
  createdAt: string;
};
