import "server-only";
import { collectionsConfig } from "@/config/collections.config";
import { ROUTES } from "@/constants/routes";
import { getStore } from "@/features/store/services/store.service";
import { applyScope } from "../lib/listing";
import type { ListingScope, MultiFacetKey } from "../models/listing.model";
import { getCatalog } from "./catalog.service";

/** Everything a category or collection page needs to render its listing. */
export type BrowsePage = {
  slug: string;
  title: string;
  description?: string;
  breadcrumbs: { label: string; href: string }[];
  scope: ListingScope;
  hiddenFacets: MultiFacetKey[];
};

const CATEGORY_PREFIX = ROUTES.category("");
const categorySlugOf = (href: string) => (href.startsWith(CATEGORY_PREFIX) ? href.slice(CATEGORY_PREFIX.length) : null);

/**
 * Categories come from the store's navigation (store.config.ts), so the menu and the
 * pages can never disagree. Top-level items are departments; their links are subcategories.
 */
export async function getCategoryPage(slug: string): Promise<BrowsePage | null> {
  "use cache";
  const store = await getStore();
  const shop = { label: "Shop", href: ROUTES.shop };

  for (const item of store.navigation) {
    const department = categorySlugOf(item.href);
    if (!department) continue;

    if (department === slug) {
      return {
        slug,
        title: item.label,
        description: `Everything in ${item.label.toLowerCase()}, from everyday basics to new arrivals.`,
        breadcrumbs: [shop],
        scope: { kind: "department", department: slug },
        hiddenFacets: ["departments"],
      };
    }

    for (const link of item.groups?.flatMap((group) => group.links) ?? []) {
      if (categorySlugOf(link.href) === slug) {
        return {
          slug,
          title: link.label,
          description: `${item.label} · ${link.label}`,
          breadcrumbs: [shop, { label: item.label, href: item.href }],
          scope: { kind: "category", categorySlug: slug },
          hiddenFacets: ["departments", "categories"],
        };
      }
    }
  }
  return null;
}

export async function listCategorySlugs(): Promise<string[]> {
  "use cache";
  const store = await getStore();
  const slugs = store.navigation.flatMap((item) => [
    categorySlugOf(item.href),
    ...(item.groups?.flatMap((group) => group.links.map((link) => categorySlugOf(link.href))) ?? []),
  ]);
  return [...new Set(slugs.filter((slug): slug is string => Boolean(slug)))];
}

export async function getCollectionPage(slug: string): Promise<BrowsePage | null> {
  "use cache";
  const collection = collectionsConfig.find((c) => c.slug === slug);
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
  return collectionsConfig.map((collection) => collection.slug);
}
