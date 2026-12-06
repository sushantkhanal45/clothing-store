import type { ProductSummary } from "../models/product.model";

/**
 * What a product card shows. Cards drawn in the browser (Load more, the wishlist) are sent only
 * this: the whole product would add its description, specs and details, which a card never shows.
 */
export type CardProduct = Pick<
  ProductSummary,
  "id" | "slug" | "name" | "sellingPrice" | "originalPrice" | "images" | "colours" | "sizes" | "variants" | "availability" | "flags" | "colourVideoUrl"
>;

export const forCard = (product: ProductSummary): CardProduct => ({
  id: product.id,
  slug: product.slug,
  name: product.name,
  sellingPrice: product.sellingPrice,
  originalPrice: product.originalPrice,
  images: product.images,
  colours: product.colours,
  sizes: product.sizes,
  variants: product.variants,
  availability: product.availability,
  flags: product.flags,
  colourVideoUrl: product.colourVideoUrl,
});
