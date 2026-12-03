import type { ProductImage } from "@/features/catalog/models/product.model";

/** Lightweight product record used for instant search suggestions. */
export type SearchItem = {
  id: string;
  slug: string;
  name: string;
  categoryName: string;
  sellingPrice: number;
  originalPrice?: number;
  image?: ProductImage;
  /** Extra words that should match: tags, colours, category slug. */
  keywords: string[];
  trending: boolean;
};

/** GET /search/suggestions: the products matching what the shopper has typed so far. */
export type SearchSuggestions = {
  /** The query the suggestions are for, normalised (see normaliseQuery). */
  query: string;
  items: SearchItem[];
};
