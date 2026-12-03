import type { ProductColour, ProductImage } from "../models/product.model";

const same = (a: string | undefined, b: string) => a !== undefined && a.toLowerCase() === b.toLowerCase();

/**
 * The photos to show while `colour` is picked: that colour's own photos, then the ones for every
 * colour. A colour without its own photos shows them all, the ones for every colour first.
 */
export function photosFor(images: ProductImage[], colour: string): ProductImage[] {
  const own = images.filter((image) => same(image.colour, colour));
  const shared = images.filter((image) => !image.colour);
  return own.length ? [...own, ...shared] : [...shared, ...images.filter((image) => image.colour)];
}

/** The colours the photos show: each colour with its own photos, and the first colour for photos without one. */
export function coloursInPhotos(colours: ProductColour[], images: ProductImage[]): ProductColour[] {
  return colours.filter((colour, i) => images.some((image) => same(image.colour, colour.name)) || (i === 0 && images.some((image) => !image.colour)));
}
