import { Reveal } from "@/components/motion/scroll-reveal";
import { ProductCard } from "@/features/catalog/components/product-card";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import type { ProductRailSection } from "../../models/homepage.model";
import { ProductCarousel } from "../product-carousel";
import { SectionHeader } from "../section-header";

/** New Arrivals, Best Sellers, Trending, Special Offers: one component, configured as grid or carousel. */
export function ProductRail({ section, products }: { section: ProductRailSection; products: ProductSummary[] }) {
  if (products.length === 0) return null;

  const cards = products.map((product) => <ProductCard key={product.id} product={product} />);

  return (
    <section aria-labelledby={`${section.id}-title`} className="container-page section-y">
      <SectionHeader
        id={`${section.id}-title`}
        heading={section.heading}
        eyebrow={section.eyebrow}
        badge={section.badge}
        viewAll={section.viewAll && { ...section.viewAll, href: section.viewAll.href }}
      />
      {section.layout === "carousel" ? (
        <ProductCarousel label={section.heading}>{cards}</ProductCarousel>
      ) : (
        <Reveal variant="stagger" className="grid grid-cols-2 gap-x-3 gap-y-8 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-10">{cards}</Reveal>
      )}
    </section>
  );
}
