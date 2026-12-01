import { HOMEPAGE_SECTION_MIN_FILL as MIN_FILL } from "@/constants/app";
import { selectBySource } from "@/features/catalog/lib/select-products";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import type { HomepageSection } from "../models/homepage.model";

/**
 * Decides which products each homepage product section shows, top to bottom, so a
 * product shown in one section isn't repeated in the next.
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

  for (const section of sections) {
    // Offers showcase: every matching product, even if shown above (see OfferCarouselSection).
    if (section.type === "offer-carousel") {
      assigned[section.id] = selectBySource(catalog, section.source).slice(0, section.limit);
      assigned[section.id]!.forEach((product) => shown.add(product.id));
      continue;
    }
    if (section.type !== "product-rail" && section.type !== "featured-collection") continue;

    const candidates = selectBySource(catalog, section.source);
    const fresh = candidates.filter((product) => !shown.has(product.id));
    const picked = fresh.slice(0, section.limit);

    const target = Math.min(section.limit, MIN_FILL);
    if (picked.length < target) {
      const repeats = candidates.filter((product) => shown.has(product.id));
      picked.push(...repeats.slice(0, target - picked.length));
    }

    picked.forEach((product) => shown.add(product.id));
    assigned[section.id] = picked;
  }

  return assigned;
}
