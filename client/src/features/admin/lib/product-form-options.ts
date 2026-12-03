import "server-only";
import { collectionTagsOf, productCategoriesOf } from "@clothing-store/shared";
import { getCollections } from "@/features/catalog/services/collections.service";
import { getStore } from "@/features/store/services/store.service";

/** A category a product can go in (e.g. Women › Tops). `visible` false: hidden in the shop's menu. */
export type CategoryOption = { slug: string; name: string; department: string; visible?: boolean };
/** A tag that puts a product into a collection (e.g. "festive" → The Festive Edit). */
export type CollectionTag = { tag: string; title: string };
export type ProductFormOptions = { categories: CategoryOption[]; collectionTags: CollectionTag[] };

/**
 * Choices for the product form: the shop's categories (admin › Categories, hidden ones too, so a
 * product can be filed before its category is shown) and the tags the shop's collections use
 * (admin › Collections). Runs on the server; the page passes the result to the form.
 */
export async function getProductFormOptions(): Promise<ProductFormOptions> {
  const [store, collections] = await Promise.all([getStore(), getCollections()]);
  return { categories: productCategoriesOf(store.categories), collectionTags: collectionTagsOf(collections) };
}
