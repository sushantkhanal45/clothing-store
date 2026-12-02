import "server-only";
import { collectionsConfig } from "@/config/collections.config";
import { getStore } from "@/features/store/services/store.service";

/** A category a product can go in: a subcategory from the shop's menu (e.g. Women › Tops). */
export type CategoryOption = { slug: string; name: string; department: string };
/** A tag that puts a product into a collection (e.g. "festive" → The Festive Edit). */
export type CollectionTag = { tag: string; title: string };
export type ProductFormOptions = { categories: CategoryOption[]; collectionTags: CollectionTag[] };

const CATEGORY_PREFIX = "/categories/";

/**
 * Choices for the product form, read from the shop's own settings so the admin can only
 * pick categories that exist in the menu (store.config.ts) and tags that collections use
 * (collections.config.ts). Runs on the server; the page passes the result to the form.
 */
export async function getProductFormOptions(): Promise<ProductFormOptions> {
  const store = await getStore();
  const categories = store.navigation.flatMap((item) =>
    item.href.startsWith(CATEGORY_PREFIX)
      ? (item.groups ?? []).flatMap((group) =>
          group.links
            .filter((link) => link.href.startsWith(CATEGORY_PREFIX))
            .map((link) => ({ slug: link.href.slice(CATEGORY_PREFIX.length), name: link.label, department: item.label })),
        )
      : [],
  );
  const collectionTags = collectionsConfig.flatMap((c) => (c.source.kind === "tag" ? [{ tag: c.source.tag, title: c.title }] : []));
  return { categories: [...new Map(categories.map((c) => [c.slug, c])).values()], collectionTags };
}
