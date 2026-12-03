import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/motion/scroll-reveal";
import { Price } from "@/features/catalog/components/price";
import { ProductMedia } from "@/features/catalog/components/product-media";
import { getProductsBySlugs } from "@/features/catalog/services/catalog.service";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";
import { formatNPR } from "@/lib/money";
import type { ShopTheLookSection } from "../../models/homepage.model";
import { CampaignVisual } from "../campaign-visual";

/** Styled outfit with numbered hotspots, and the pieces listed alongside. */
export async function ShopTheLook({ section }: { section: ShopTheLookSection }) {
  const products = await getProductsBySlugs(section.items.map((item) => item.productSlug));
  if (products.length === 0) return null;
  const total = products.reduce((sum, product) => sum + product.sellingPrice, 0);
  // Look photos are portrait; the drawn fallback is a wider composition.
  const isPhoto = Boolean(section.media.desktopUrl || section.media.mobileUrl);

  return (
    <section aria-labelledby={`${section.id}-title`} className="container-page section-y">
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-12 lg:items-center">
        <Reveal
          variant="unveil"
          className={cn(
            "relative overflow-hidden bg-surface",
            isPhoto ? "aspect-[4/5] lg:col-span-5" : "aspect-square sm:aspect-[5/4] lg:col-span-7",
          )}
        >
          <CampaignVisual media={section.media} sizes="(min-width: 1024px) 40vw, 100vw" artScale={0.9}>
            {section.items.map((item, index) => {
              const product = products.find((p) => p.slug === item.productSlug);
              if (!product) return null;
              return (
                <Link
                  key={item.productSlug}
                  href={ROUTES.product(product.slug)}
                  aria-label={`${index + 1}: ${product.name}`}
                  className="absolute z-10 grid size-8 -translate-1/2 place-items-center rounded-full bg-background text-xs font-bold text-foreground shadow-[0_0_0_4px_rgb(255_255_255/0.45)] transition-transform hover:scale-110 hover:bg-accent hover:text-accent-foreground"
                  style={{ left: `${item.x}%`, top: `${item.y}%` }}
                >
                  {index + 1}
                </Link>
              );
            })}
          </CampaignVisual>
        </Reveal>

        <div className={isPhoto ? "lg:col-span-6 lg:col-start-7" : "lg:col-span-5"}>
          <p className="eyebrow text-muted-foreground">{section.eyebrow}</p>
          <h2 id={`${section.id}-title`} className="heading-display mt-2 text-display-md">
            {section.heading}
          </h2>

          <Reveal as="ol" variant="stagger" className="mt-6 divide-y divide-border border-y border-border">
            {section.items.map((item, index) => {
              const product = products.find((p) => p.slug === item.productSlug);
              if (!product) return null;
              return (
                <li key={item.productSlug}>
                  <Link href={ROUTES.product(product.slug)} className="group flex items-center gap-4 py-3">
                    <span aria-hidden="true" className="tabular w-4 text-xs font-bold text-muted-foreground">
                      {index + 1}
                    </span>
                    <span className="relative aspect-[3/4] w-16 shrink-0 overflow-hidden bg-surface">
                      {product.images[0] && <ProductMedia image={product.images[0]} sizes="64px" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-muted-foreground">{product.categoryName}</span>
                      <span className="block truncate text-sm font-semibold group-hover:text-accent">{product.name}</span>
                      <Price sellingPrice={product.sellingPrice} originalPrice={product.originalPrice} className="mt-0.5" />
                    </span>
                    <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                  </Link>
                </li>
              );
            })}
          </Reveal>

          <p className="tabular mt-4 flex items-baseline justify-between text-sm">
            <span className="text-muted-foreground">Complete look · {products.length} pieces</span>
            <span className="font-bold">{formatNPR(total)}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
