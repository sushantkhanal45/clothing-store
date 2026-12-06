"use client";

import { photosFor } from "../../lib/colour-photos";
import type { ProductImage } from "../../models/product.model";
import { ProductMedia } from "../product-media";
import { useSelectedColour } from "./selected-colour";

/**
 * Product page photos: a swipeable row on phones, a column on desktop. Shows the picked colour's
 * own photos first (see photosFor); picking another colour starts the row again from its first photo.
 */
export function ProductGallery({ images, initialColour }: { images: ProductImage[]; initialColour: string }) {
  const [colour] = useSelectedColour(initialColour);
  return (
    <ul key={colour} className="scroll-row -mx-4 gap-2 sm:-mx-6 lg:mx-0 lg:grid lg:grid-cols-1 lg:gap-3 lg:overflow-visible">
      {photosFor(images, colour).map((image, index) => (
        <li key={`${image.url ?? image.art?.kind}-${index}`} className="w-full shrink-0 lg:w-auto">
          <div className="relative mx-auto aspect-[3/4] w-full overflow-hidden bg-surface lg:max-w-[42rem]">
            {/* On large screens the photo stops at 42rem (672px) wide, from about 1280px; below that it's 7 of 12 columns. */}
            <ProductMedia image={image} sizes="(min-width: 1280px) 672px, (min-width: 1024px) 53vw, 100vw" priority={index === 0} />
          </div>
        </li>
      ))}
    </ul>
  );
}
