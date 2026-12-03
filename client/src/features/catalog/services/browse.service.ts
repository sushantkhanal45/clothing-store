import "server-only";
import { ROUTES } from "@/constants/routes";
import { getStore } from "@/features/store/services/store.service";
import { applyScope } from "../lib/listing";
import type { ListingScope, MultiFacetKey } from "../models/listing.model";
import { getCatalog } from "./catalog.service";
import { getCollections } from "./collections.service";

/** Everything a category or collection page needs to render its listing. */
export type BrowsePage = {
  slug: string;
  title: string;
  description?: string;
  breadcrumbs: { label: string; href: string }[];
  scope: ListingScope;
  hiddenFacets: MultiFacetKey[];
};

/**
 * Category pages follow the admin's Categories: a visible department, or a visible category in a
 * visible department. Hidden ones have no page (their products still show in Shop all and search).
 */
export async function getCategoryPage(slug: string): Promise<BrowsePage | null> {
  "use cache";
  const store = await getStore();
  const shop = { label: "Shop", href: ROUTES.shop };

  for (const department of store.categories) {
    if (!department.visible) continue;

    if (department.slug === slug) {
      return {
        slug,
        title: department.name,
        description: department.description || `Everything in ${department.name.toLowerCase()}, from everyday basics to new arrivals.`,
        breadcrumbs: [shop],
        scope: { kind: "department", department: slug },
        hiddenFacets: ["departments"],
      };
    }

    const category = department.children.find((child) => child.visible && child.slug === slug);
    if (category) {
      return {
        slug,
        title: category.name,
        description: category.description || `${department.name} · ${category.name}`,
        breadcrumbs: [shop, { label: department.name, href: ROUTES.category(department.slug) }],
        scope: { kind: "category", categorySlug: slug },
        hiddenFacets: ["departments", "categories"],
      };
    }
  }
  return null;
}

export async function listCategorySlugs(): Promise<string[]> {
  "use cache";
  const store = await getStore();
  return store.categories
    .filter((department) => department.visible)
    .flatMap((department) => [department.slug, ...department.children.filter((child) => child.visible).map((child) => child.slug)]);
}

/** Collection pages follow the admin's Collections: hidden ones have no page. */
export async function getCollectionPage(slug: string): Promise<BrowsePage | null> {
  "use cache";
  const collection = (await getCollections()).find((c) => c.slug === slug);
  if (!collection) return null;
  return {
    slug,
    title: collection.title,
    description: collection.description,
    breadcrumbs: [{ label: "Shop", href: ROUTES.shop }],
    scope: { kind: "source", source: collection.source },
    hiddenFacets: [],
  };
}

/**
 * True when a category or collection page has products to show. Empty ones ("Nothing here yet")
 * are left out of the sitemap and ask search engines not to index them until they fill up.
 */
export async function hasProducts(page: BrowsePage): Promise<boolean> {
  return applyScope(await getCatalog(), page.scope).length > 0;
}

export async function listCollectionSlugs(): Promise<string[]> {
  "use cache";
  return (await getCollections()).map((collection) => collection.slug);
}
