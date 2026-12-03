import type { MetadataRoute } from "next";
import { SITE_URL } from "@/constants/app";
import { ROUTES } from "@/constants/routes";
import { getCategoryPage, getCollectionPage, hasProducts, listCategorySlugs, listCollectionSlugs } from "@/features/catalog/services/browse.service";
import { getCatalog } from "@/features/catalog/services/catalog.service";

const absolute = (path: string) => new URL(path, SITE_URL).href;

if (process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_SITE_URL) {
  console.warn(`[sitemap] NEXT_PUBLIC_SITE_URL isn't set, so the sitemap and robots.txt point at ${SITE_URL}. Set it to the shop's real address.`);
}

/**
 * /sitemap.xml: every page a search engine should know about. Products, categories and
 * collections come from the same cached catalogue as the shop (refreshed about once a
 * minute), so new products appear and hidden ones drop out by themselves. Categories and
 * collections with no products yet are left out until they have some.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [catalog, categorySlugs, collectionSlugs] = await Promise.all([getCatalog(), listCategorySlugs(), listCollectionSlugs()]);

  const [categories, collections] = await Promise.all([
    Promise.all(categorySlugs.map(async (slug) => ({ path: ROUTES.category(slug), page: await getCategoryPage(slug) }))),
    Promise.all(collectionSlugs.map(async (slug) => ({ path: ROUTES.collection(slug), page: await getCollectionPage(slug) }))),
  ]);
  const filled = await Promise.all([...categories, ...collections].map(async (entry) => (entry.page && (await hasProducts(entry.page)) ? entry : null)));
  const withProducts = filled.filter((entry) => entry !== null);

  return [
    { url: absolute(ROUTES.home), changeFrequency: "daily", priority: 1 },
    { url: absolute(ROUTES.shop), changeFrequency: "daily", priority: 0.9 },
    ...withProducts.map(({ path }) => ({ url: absolute(path), changeFrequency: "daily" as const, priority: 0.8 })),
    ...catalog.map((product) => ({
      url: absolute(ROUTES.product(product.slug)),
      changeFrequency: "weekly" as const,
      priority: 0.7,
      // Image sitemaps help products show up in image search. (Drawn placeholders have no photo to list.)
      images: product.images
        .flatMap((image) => (image.url ? [absolute(image.url)] : []))
        .slice(0, 1),
    })),
    ...[ROUTES.about, ROUTES.contact, ROUTES.policies, ROUTES.trackOrder].map((path) => ({
      url: absolute(path),
      changeFrequency: "monthly" as const,
      priority: 0.3,
    })),
  ];
}
