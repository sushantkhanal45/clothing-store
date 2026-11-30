import type { HomepageSection } from "../models/homepage.model";
import { BrandStory } from "../components/sections/brand-story";
import { CampaignBanner } from "../components/sections/campaign-banner";
import { CategoryTiles } from "../components/sections/category-tiles";
import { FeaturedCollection } from "../components/sections/featured-collection";
import { HeroSection } from "../components/sections/hero-section";
import { InstagramGallery } from "../components/sections/instagram-gallery";
import { ProductRail } from "../components/sections/product-rail";
import { ShopTheLook } from "../components/sections/shop-the-look";

/** Renders configured homepage sections in order. Adding a section type = model + component + one case here. */
function renderSection(section: HomepageSection) {
  switch (section.type) {
    case "hero":
      return <HeroSection section={section} />;
    case "category-tiles":
      return <CategoryTiles section={section} />;
    case "product-rail":
      return <ProductRail section={section} />;
    case "featured-collection":
      return <FeaturedCollection section={section} />;
    case "campaign-banner":
      return <CampaignBanner section={section} />;
    case "shop-the-look":
      return <ShopTheLook section={section} />;
    case "instagram":
      return <InstagramGallery section={section} />;
    case "brand-story":
      return <BrandStory section={section} />;
  }
}

export function HomeView({ sections }: { sections: HomepageSection[] }) {
  return (
    <>
      {sections.map((section) => (
        <div key={section.id} data-section={section.type}>
          {renderSection(section)}
        </div>
      ))}
    </>
  );
}
