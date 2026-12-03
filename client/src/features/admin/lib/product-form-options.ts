import "server-only";
import { productCategoriesOf } from "@clothing-store/shared";
import { collectionsConfig } from "@/config/collections.config";
import { getStore } from "@/features/store/services/store.service";

/** A category a product can go in (e.g. Women › Tops). `visible` false: hidden in the shop's menu. */
export type CategoryOption = { slug: string; name: string; department: string; visible?: boolean };
/** A tag that puts a product into a collection (e.g. "festive" → The Festive Edit). */
export type CollectionTag = { tag: string; title: string };
export type ProductFormOptions = { categories: CategoryOption[]; collectionTags: CollectionTag[] };

/**
 * Choices for the product form: the shop's categories (admin › Categories, hidden ones too, so a
 * product can be filed before its category is shown) and the tags collections use
 * (collections.config.ts). Runs on the server; the page passes the result to the form.
 */
export async function getProductFormOptions(): Promise<ProductFormOptions> {
  const store = await getStore();
  const collectionTags = collectionsConfig.flatMap((c) => (c.source.kind === "tag" ? [{ tag: c.source.tag, title: c.title }] : []));
  return { categories: productCategoriesOf(store.categories), collectionTags };
}
