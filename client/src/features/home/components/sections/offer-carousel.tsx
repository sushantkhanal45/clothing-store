import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import { discountPercent } from "@/lib/money";
import type { OfferCarouselSection } from "../../models/homepage.model";
import { OfferTrack, type OfferSlide } from "./offer-track";

/** Product images gliding right to left across a full-width scenic photo; each opens its product page. */
export function OfferCarousel({ section, products }: { section: OfferCarouselSection; products: ProductSummary[] }) {
  if (products.length === 0) return null;

  const slides: OfferSlide[] = products.map((product) => ({
    id: product.id,
    slug: product.slug,
    name: product.name,
    categoryName: product.categoryName,
    image: product.images[0],
    sellingPrice: product.sellingPrice,
    originalPrice: product.originalPrice,
    discount: discountPercent(product.sellingPrice, product.originalPrice),
  }));

  return (
    <section aria-labelledby={`${section.id}-title`} className="relative isolate my-10 overflow-hidden text-white lg:my-16">
      <Image src={section.background.url} alt="" fill sizes="100vw" className="-z-20 object-cover" />
      {/* Light at the top so the scenery shows, darker at the bottom so names and prices stay readable. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-b from-black/35 via-black/10 to-black/70" />
      <span className="sr-only">{section.background.alt}</span>

      <div className="container-page pt-12 text-center lg:pt-16">
        {section.eyebrow && <p className="text-[0.6875rem] font-semibold tracking-[0.3em] text-white/85 uppercase">{section.eyebrow}</p>}
        <h2 id={`${section.id}-title`} className="heading-display mt-2 text-display-md drop-shadow-sm">
          {section.heading}
        </h2>
        {section.subheading && <p className="mx-auto mt-2 max-w-md text-sm text-white/85">{section.subheading}</p>}
      </div>

      <OfferTrack slides={slides} label={section.heading} />

      {section.viewAll && (
        <div className="container-page flex justify-center pt-6 pb-10 lg:pb-14">
          <Link
            href={section.viewAll.href}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-white/15 px-6 text-sm font-semibold ring-1 ring-white/40 backdrop-blur-md transition-colors hover:bg-white hover:text-foreground"
          >
            {section.viewAll.label} <ArrowRight className="size-4" />
          </Link>
        </div>
      )}
    </section>
  );
}
