import Link from "next/link";
import { Reveal } from "@/components/motion/scroll-reveal";
import { buttonClasses } from "@/components/ui/button";
import { ProductCard } from "@/features/catalog/components/product-card";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import type { FeaturedCollectionSection } from "../../models/homepage.model";
import { CampaignVisual } from "../campaign-visual";

/** Split layout: editorial collection banner beside a 2×2 product grid. */
export function FeaturedCollection({ section, products }: { section: FeaturedCollectionSection; products: ProductSummary[] }) {
  return (
    <section aria-labelledby={`${section.id}-title`} className="container-page section-y">
      <div className="grid gap-x-5 gap-y-8 lg:grid-cols-12">
        <Reveal variant="unveil" className="relative flex min-h-[26rem] flex-col justify-end overflow-hidden bg-editorial text-editorial-foreground sm:min-h-[30rem] lg:col-span-6 lg:min-h-0">
          <CampaignVisual
            media={section.media}
            sizes="(min-width: 1024px) 45vw, 100vw"
            artScale={0.72}
            artClassName="bottom-[42%] lg:bottom-[34%]"
          />
          <div className="relative bg-gradient-to-t from-editorial via-editorial/95 to-transparent p-6 pt-16 sm:p-8 sm:pt-20 lg:p-10">
            <p className="eyebrow opacity-80">{section.eyebrow}</p>
            <h2 id={`${section.id}-title`} className="heading-display mt-2 text-display-md">
              {section.heading}
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed opacity-85">{section.body}</p>
            <Link href={section.cta.href} className={buttonClasses({ variant: "inverse", className: "mt-6" })}>
              {section.cta.label}
            </Link>
          </div>
        </Reveal>

        <Reveal variant="stagger" className="grid grid-cols-2 gap-x-3 gap-y-8 lg:col-span-6 lg:gap-x-5">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              imageSizes="(min-width: 1024px) 24vw, 48vw"
            />
          ))}
        </Reveal>
      </div>
    </section>
  );
}
