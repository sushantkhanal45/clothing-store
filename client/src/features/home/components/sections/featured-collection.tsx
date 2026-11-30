import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { GarmentComposition } from "@/features/catalog/components/garment-art";
import { ProductCard } from "@/features/catalog/components/product-card";
import { getProductsForSource } from "@/features/catalog/services/catalog.service";
import type { FeaturedCollectionSection } from "../../models/homepage.model";

/** Split layout: editorial collection banner beside a 2×2 product grid. */
export async function FeaturedCollection({ section }: { section: FeaturedCollectionSection }) {
  const products = await getProductsForSource(section.source, section.limit);

  return (
    <section aria-labelledby={`${section.id}-title`} className="container-page section-y">
      <div className="grid gap-x-5 gap-y-8 lg:grid-cols-12">
        <div className="relative flex min-h-[26rem] flex-col justify-end overflow-hidden bg-editorial text-editorial-foreground sm:min-h-[30rem] lg:col-span-6 lg:min-h-0">
          <div role="img" aria-label={section.media.alt} className="absolute inset-x-0 top-0 bottom-[42%] lg:bottom-[34%]">
            <GarmentComposition items={section.media.art ?? []} scale={0.72} />
          </div>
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
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-8 lg:col-span-6 lg:gap-x-5">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
             
              imageSizes="(min-width: 1024px) 24vw, 48vw"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
