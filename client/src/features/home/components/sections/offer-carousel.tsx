import Image from "next/image";
import { Parallax } from "@/components/motion/parallax";
import { Reveal } from "@/components/motion/scroll-reveal";
import { byDepartmentOrder, departmentLabel, departmentOf } from "@/features/catalog/lib/listing";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import { resizable } from "@/lib/images";
import { discountPercent } from "@/lib/money";
import type { OfferCarouselSection } from "../../models/homepage.model";
import { OfferDeals, type DealFilter } from "./offer-deals";
import type { OfferSlide } from "./offer-track";

/**
 * Product images gliding right to left across a full-width scenic photo; each opens its
 * product page. Optional chips above the strip show one department's deals.
 */
export function OfferCarousel({ section, products }: { section: OfferCarouselSection; products: ProductSummary[] }) {
  if (products.length === 0) return null;

  const slides: OfferSlide[] = products.map((product) => ({
    id: product.id,
    slug: product.slug,
    name: product.name,
    categoryName: product.categoryName,
    department: departmentOf(product),
    image: product.images[0],
    sellingPrice: product.sellingPrice,
    originalPrice: product.originalPrice,
    discount: discountPercent(product.sellingPrice, product.originalPrice),
  }));

  // One chip per department that has deals, in menu order, with how many deals it has.
  const counts = new Map<string, number>();
  for (const slide of slides) counts.set(slide.department, (counts.get(slide.department) ?? 0) + 1);
  // Departments are named as the admin's Categories name them.
  const labels = new Map(products.map((product) => [departmentOf(product), product.departmentName ?? departmentLabel(departmentOf(product))]));
  const filters: DealFilter[] = section.departmentFilter
    ? [...counts.keys()].sort(byDepartmentOrder).map((value) => ({ value, label: labels.get(value)!, count: counts.get(value)! }))
    : [];

  return (
    <section aria-labelledby={`${section.id}-title`} className="relative isolate my-10 overflow-hidden text-white lg:my-16">
      {/* Taller than the section so it can drift a little as the page scrolls (desktop). */}
      <Parallax amount={10} className="absolute inset-x-0 -inset-y-[8%] -z-20">
        <Image src={section.background.url} alt="" fill sizes="100vw" unoptimized={!resizable(section.background.url)} className="object-cover" />
      </Parallax>
      {/* Light at the top so the scenery shows, darker at the bottom so names and prices stay readable. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-b from-black/35 via-black/10 to-black/70" />
      <span className="sr-only">{section.background.alt}</span>

      <Reveal className="container-page pt-12 text-center lg:pt-16">
        {section.eyebrow && <p className="text-[0.6875rem] font-semibold tracking-[0.3em] text-white/85 uppercase">{section.eyebrow}</p>}
        <h2 id={`${section.id}-title`} className="heading-display mt-2 text-display-md drop-shadow-sm">
          {section.heading}
        </h2>
        {section.subheading && <p className="mx-auto mt-2 max-w-md text-sm text-white/85">{section.subheading}</p>}
      </Reveal>

      <OfferDeals slides={slides} filters={filters} label={section.heading} viewAll={section.viewAll} />
    </section>
  );
}
