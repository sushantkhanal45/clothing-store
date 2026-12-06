import Image from "next/image";
import { cn } from "@/lib/cn";
import { resizable } from "@/lib/images";
import type { ProductImage } from "../models/product.model";
import { ProductArt } from "./garment-art";

type ProductMediaProps = {
  image: ProductImage;
  sizes: string;
  priority?: boolean;
  className?: string;
};

/**
 * Renders a product image into a positioned parent (the parent owns the 3:4 ratio).
 * Real catalogue images go through next/image for responsive delivery;
 * demo products fall back to generated artwork.
 */
export function ProductMedia({ image, sizes, priority, className }: ProductMediaProps) {
  if (image.url) {
    return (
      <Image
        src={image.url}
        alt={image.alt}
        fill
        sizes={sizes}
        priority={priority}
        unoptimized={!resizable(image.url)}
        className={cn("object-cover", className)}
      />
    );
  }
  if (image.art) {
    return (
      <div role="img" aria-label={image.alt} className={cn("absolute inset-0", className)}>
        <ProductArt {...image.art} />
      </div>
    );
  }
  return <div aria-hidden="true" className={cn("absolute inset-0 bg-surface", className)} />;
}
