import Link from "next/link";
import { ProductMedia } from "@/features/catalog/components/product-media";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";
import { formatNPR } from "@/lib/money";
import { HERO_COLLAGE_SIZE } from "../lib/assign-section-products";

/** Uneven heights give the row a hand-placed, editorial look. */
const OFFSETS = ["-translate-y-[7%]", "translate-y-[9%]", "-translate-y-[1%]"];

/**
 * A hero slide's visual made of products: three photos in a staggered row, each opening its
 * product page. On phones the slide's copy covers the lower part, so the row sits higher.
 */
export function HeroCollage({ products, priority }: { products: ProductSummary[]; priority?: boolean }) {
  return (
    <div className="absolute inset-x-0 top-0 bottom-[42%] flex items-center justify-center gap-[3.5%] px-[7%] sm:bottom-[30%] lg:bottom-0 lg:px-[9%]">
      {products.slice(0, HERO_COLLAGE_SIZE).map((product, index) => (
        <Link
          key={product.id}
          href={ROUTES.product(product.slug)}
          className={cn("group relative block w-[29%] shrink-0", OFFSETS[index % OFFSETS.length])}
        >
          {/* The slide change animates this inner card, so the link keeps its offset. */}
          <span data-hero-card className="block">
            <span className="relative block aspect-[3/4] overflow-hidden bg-surface shadow-[0_28px_50px_-28px_rgba(25,25,25,0.55)]">
              {product.images[0] && (
                <ProductMedia
                  image={product.images[0]}
                  sizes="(min-width: 1024px) 17vw, 29vw"
                  priority={priority}
                  className="transition-transform duration-700 group-hover:scale-105"
                />
              )}
              <span aria-hidden="true" className="tabular absolute top-2 left-2 grid h-6 min-w-6 place-items-center rounded-full bg-background/90 px-1.5 text-[0.625rem] font-bold">
                0{index + 1}
              </span>
            </span>
            <span className="mt-2.5 block truncate text-[0.8125rem] font-semibold max-sm:sr-only">{product.name}</span>
            <span className="tabular block text-[0.8125rem] text-muted-foreground max-sm:sr-only">{formatNPR(product.sellingPrice)}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
