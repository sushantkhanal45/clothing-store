import Image from "next/image";
import { cn } from "@/lib/cn";
import type { ProductImage } from "../models/product.model";
import { ProductArt } from "./garment-art";

type ProductMediaProps = {
  image: ProductImage;
  sizes: string;
  priority?: boolean;
  className?: string;
};

/**
 * next/image resizes photos only from this site and the hosts in next.config.ts (Cloudinary).
 * Links from elsewhere (bulk import, until photo upload is switched on) are shown as they are.
 */
export const resizable = (url: string) => url.startsWith("/") || url.startsWith("https://res.cloudinary.com/");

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
