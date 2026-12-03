import type { ProductSummary } from "@/features/catalog/models/product.model";
import type { HomepageSection } from "../models/homepage.model";
import { BrandStory } from "../components/sections/brand-story";
import { CampaignBanner } from "../components/sections/campaign-banner";
import { CategoryTiles } from "../components/sections/category-tiles";
import { FeaturedCollection } from "../components/sections/featured-collection";
import { HeroSection } from "../components/sections/hero-section";
import { InstagramGallery } from "../components/sections/instagram-gallery";
import { OfferCarousel } from "../components/sections/offer-carousel";
import { ProductRail } from "../components/sections/product-rail";
import { ShopTheLook } from "../components/sections/shop-the-look";

type SectionProducts = Record<string, ProductSummary[]>;

/** Renders configured homepage sections in order. Adding a section type = model + component + one case here. */
function renderSection(section: HomepageSection, products: SectionProducts) {
  switch (section.type) {
    case "hero":
      return <HeroSection section={section} products={products} />;
    case "category-tiles":
      return <CategoryTiles section={section} />;
    case "product-rail":
      return <ProductRail section={section} products={products[section.id] ?? []} />;
    case "featured-collection":
      return <FeaturedCollection section={section} products={products[section.id] ?? []} />;
    case "campaign-banner":
      return <CampaignBanner section={section} />;
    case "shop-the-look":
      return <ShopTheLook section={section} />;
    case "instagram":
      return <InstagramGallery section={section} />;
    case "brand-story":
      return <BrandStory section={section} />;
    case "offer-carousel":
      return <OfferCarousel section={section} products={products[section.id] ?? []} />;
  }
}

/** `sectionProducts` maps each product section's id to the products it shows (see assignSectionProducts). */
export function HomeView({ sections, sectionProducts }: { sections: HomepageSection[]; sectionProducts: SectionProducts }) {
  return (
    <>
      {sections.map((section) => (
        <div key={section.id} data-section={section.type}>
          {renderSection(section, sectionProducts)}
        </div>
      ))}
    </>
  );
}
