import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { CardProduct } from "../lib/card-product";
import { ColourSwatches } from "./colour-swatches";
import { Price } from "./price";
import { ProductMedia } from "./product-media";
import { QuickAdd } from "./quick-add";
import { QuickAddSheet } from "./quick-add-sheet";
import { WishlistButton } from "./wishlist-button";
import { ROUTES } from "@/constants/routes";

type ProductCardProps = {
  product: CardProduct;
  /** Responsive `sizes` hint for the image, matched to the surrounding grid. */
  imageSizes?: string;
  priority?: boolean;
  className?: string;
};

/**
 * Only what the quick-add parts use. They run in the browser, so what they're given is written into
 * the page for every card: the whole product would add its description, specs and details too.
 */
const forQuickAdd = (product: CardProduct) => ({
  id: product.id,
  slug: product.slug,
  name: product.name,
  sellingPrice: product.sellingPrice,
  originalPrice: product.originalPrice,
  sizes: product.sizes,
  variants: product.variants,
  colours: product.colours,
  images: product.images,
  colourVideoUrl: product.colourVideoUrl,
});

function badgesFor(product: CardProduct) {
  const badges: { label: string; tone: "new" | "sale" | "bestseller" | "soon" }[] = [];
  if (product.availability === "COMING_SOON") badges.push({ label: "Coming soon", tone: "soon" });
  if (product.flags.onSale && product.availability === "ACTIVE") badges.push({ label: "Sale", tone: "sale" });
  if (product.flags.newArrival) badges.push({ label: "New", tone: "new" });
  else if (product.flags.bestSeller) badges.push({ label: "Bestseller", tone: "bestseller" });
  return badges.slice(0, 2);
}

/**
 * Product card. Server-rendered; only the wishlist toggle and quick-add (desktop hover panel, mobile sheet) hydrate.
 * Load more and the wishlist draw it in the browser, from a CardProduct.
 * The whole card is one link (stretched from the product name) for clean screen-reader output.
 */
export function ProductCard({
  product,
  imageSizes = "(min-width: 1280px) 22vw, (min-width: 1024px) 30vw, 48vw",
  priority,
  className,
}: ProductCardProps) {
  const [primary, secondary] = product.images;
  const href = ROUTES.product(product.slug);
  const orderable = product.availability === "ACTIVE";
  const badges = badgesFor(product);

  return (
    <article
      className={cn(
        "group glass-card flex flex-col p-2 transition-[translate] duration-300 ease-out sm:p-2.5 [@media(hover:hover)]:hover:-translate-y-1",
        className,
      )}
    >
      {/* What the glass shows: the photo, heavily blurred, under the card's frost (glass-card::after),
          which gets whiter towards the bottom so the name and price stay readable. */}
      {primary && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
          <ProductMedia image={{ ...primary, alt: "" }} sizes="64px" className="scale-150 blur-2xl saturate-150" />
        </div>
      )}

      <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-surface">
        {primary && (
          <ProductMedia
            image={primary}
            sizes={imageSizes}
            priority={priority}
            className={cn("transition-transform duration-700 ease-out", secondary ? "" : "group-hover:scale-[1.03]")}
          />
        )}
        {/* Shown on hover, so only where there's hover: hidden, a phone doesn't download it. */}
        {secondary && (
          <ProductMedia
            image={secondary}
            sizes={imageSizes}
            className="hidden opacity-0 transition-opacity duration-500 [@media(hover:hover)]:block [@media(hover:hover)]:group-hover:opacity-100"
          />
        )}

        {!orderable && product.availability === "OUT_OF_STOCK" && (
          <div className="glass absolute inset-x-0 bottom-0 py-2 text-center text-2xs font-bold tracking-[0.12em] text-muted-foreground uppercase">
            Out of stock
          </div>
        )}

        {badges.length > 0 && (
          <div className="pointer-events-none absolute top-2 left-2 z-10 flex flex-col items-start gap-1">
            {badges.map((badge) => (
              <Badge key={badge.label} tone={badge.tone}>
                {badge.label}
              </Badge>
            ))}
          </div>
        )}

        <WishlistButton productId={product.id} productName={product.name} className="absolute top-0.5 right-0.5 z-20" />
        {orderable && <QuickAddParts product={forQuickAdd(product)} />}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 px-1 pt-3 pb-1.5">
        <ColourSwatches colours={product.colours} />
        <h3 className="line-clamp-2 text-[0.8125rem] leading-snug font-medium text-foreground sm:text-sm">
          <Link href={href} className="after:absolute after:inset-0 after:z-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring">
            {product.name}
          </Link>
        </h3>
        <Price sellingPrice={product.sellingPrice} originalPrice={product.originalPrice} />
      </div>
    </article>
  );
}

/** One object for both parts, so the page carries it once. */
function QuickAddParts({ product }: { product: ReturnType<typeof forQuickAdd> }) {
  return (
    <>
      <QuickAdd product={product} />
      <QuickAddSheet product={product} />
    </>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="glass-card flex flex-col p-2 sm:p-2.5" aria-hidden="true">
      <div className="aspect-[3/4] animate-pulse rounded-xl bg-surface" />
      <div className="px-1 pt-3 pb-1.5">
        <div className="h-3 w-16 animate-pulse rounded-full bg-surface" />
        <div className="mt-2 h-3.5 w-3/4 animate-pulse rounded-full bg-surface" />
        <div className="mt-2 h-3.5 w-1/3 animate-pulse rounded-full bg-surface" />
      </div>
    </div>
  );
}
