import { findCategory, tileCategory, type Department } from "@clothing-store/shared";
import { ROUTES } from "@/constants/routes";
import { applyScope } from "@/features/catalog/lib/listing";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import type { CategoryTile, HomepageSection } from "../models/homepage.model";

/**
 * What each Shop by category section shows, by section id.
 *
 * A department's or category's tile shows its current name, links to its page, and shows its
 * photo (admin › Categories), or without one the cover photo of a product in it. It's left out
 * while the category is hidden or deleted, or has no products in the shop: its page would be
 * missing or say "Nothing here yet". An older tile with a link of its own is shown as it is,
 * unless its link is a category page: then it follows that category like the others.
 */
export function assignCategoryTiles(sections: HomepageSection[], departments: Department[], catalog: ProductSummary[]): Record<string, CategoryTile[]> {
  const assigned: Record<string, CategoryTile[]> = {};

  for (const section of sections) {
    if (section.type !== "category-tiles") continue;
    const shown = new Set<string>();

    assigned[section.id] = section.tiles.flatMap((tile): CategoryTile[] => {
      const slug = tileCategory(tile);
      if (slug === null) return "category" in tile ? [] : [tile];

      const found = findCategory(departments, slug);
      if (!found?.shown || shown.has(slug)) return [];
      const products = applyScope(catalog, found.department ? { kind: "category", categorySlug: slug } : { kind: "department", department: slug });
      if (products.length === 0) return [];

      shown.add(slug);
      const cover = products.map((product) => product.images[0]).find((image) => image?.url) ?? products[0]?.images[0];
      return [{ label: found.item.name, href: ROUTES.category(slug), image: found.item.image || cover?.url, art: cover?.art }];
    });
  }

  return assigned;
}
