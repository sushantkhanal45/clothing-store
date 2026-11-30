import { ProductCard } from "@/features/catalog/components/product-card";
import { getProductsForSource } from "@/features/catalog/services/catalog.service";
import type { ProductRailSection } from "../../models/homepage.model";
import { ProductCarousel } from "../product-carousel";
import { SectionHeader } from "../section-header";

/** New Arrivals, Best Sellers, Trending, Special Offers: one component, configured as grid or carousel. */
export async function ProductRail({ section }: { section: ProductRailSection }) {
  const products = await getProductsForSource(section.source, section.limit);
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
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-10">{cards}</div>
      )}
    </section>
  );
}
