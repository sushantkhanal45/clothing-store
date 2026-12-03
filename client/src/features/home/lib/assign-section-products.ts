import { HOMEPAGE_SECTION_MIN_FILL as MIN_FILL } from "@/constants/app";
import { selectBySource } from "@/features/catalog/lib/select-products";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import type { HomepageSection } from "../models/homepage.model";

/** How many products a hero collage slide shows (see HeroCollage). */
export const HERO_COLLAGE_SIZE = 3;

/** Key for a hero slide's products in the assignment ("hero/new-in"). */
export const heroSlideKey = (sectionId: string, slideId: string) => `${sectionId}/${slideId}`;

/**
 * Decides which products each homepage product section shows, top to bottom, so a
 * product shown in one section isn't repeated in the next. A hero slide made of products
 * counts as a section (keyed by heroSlideKey), so the rows below don't repeat it.
 *
 * Each section takes products not yet shown higher up the page. Only if that leaves it
 * with fewer than MIN_FILL cards does it top up with already-shown products, so a
 * section never looks empty. Hand-picked spots (hero spotlight, shop the look) are
 * curated on purpose and are left alone.
 */
export function assignSectionProducts(
  sections: HomepageSection[],
  catalog: ProductSummary[],
): Record<string, ProductSummary[]> {
  const shown = new Set<string>();
  const assigned: Record<string, ProductSummary[]> = {};

  /** Takes up to `limit` products not shown yet; tops up with shown ones only below `minimum`. */
  const pick = (candidates: ProductSummary[], limit: number, minimum: number) => {
    const picked = candidates.filter((product) => !shown.has(product.id)).slice(0, limit);
    const target = Math.min(limit, minimum);
    if (picked.length < target) {
      const repeats = candidates.filter((product) => shown.has(product.id));
      picked.push(...repeats.slice(0, target - picked.length));
    }
    picked.forEach((product) => shown.add(product.id));
    return picked;
  };

  for (const section of sections) {
    if (section.type === "hero") {
      for (const slide of section.slides) {
        if (slide.visual.kind !== "products") continue;
        // A collage looks right only when full, so it repeats products rather than show fewer.
        assigned[heroSlideKey(section.id, slide.id)] = pick(selectBySource(catalog, slide.visual.source), HERO_COLLAGE_SIZE, HERO_COLLAGE_SIZE);
      }
      continue;
    }
    // Offers showcase: every matching product, even if shown above (see OfferCarouselSection).
    if (section.type === "offer-carousel") {
      assigned[section.id] = selectBySource(catalog, section.source).slice(0, section.limit);
      assigned[section.id]!.forEach((product) => shown.add(product.id));
      continue;
    }
    if (section.type !== "product-rail" && section.type !== "featured-collection") continue;

    assigned[section.id] = pick(selectBySource(catalog, section.source), section.limit, MIN_FILL);
  }

  return assigned;
}
