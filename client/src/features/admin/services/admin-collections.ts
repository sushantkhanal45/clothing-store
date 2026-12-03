import type { AdminCollection, CollectionInput, ReorderCollectionsInput } from "@clothing-store/shared";
import { adminRequest } from "./admin-api";

type List = { collections: AdminCollection[] };

/** GET /admin/collections: every collection in order, with product counts. Every change below answers with the same list. */
export async function listCollections(signal?: AbortSignal): Promise<AdminCollection[]> {
  return (await adminRequest<List>("/collections", { signal })).collections;
}

/** POST /admin/collections: its page address is made from the title. */
export async function createCollection(input: CollectionInput): Promise<AdminCollection[]> {
  return (await adminRequest<List>("/collections", { method: "POST", body: input })).collections;
}

/** PUT /admin/collections/:slug: everything but the page address. */
export async function updateCollection(slug: string, input: CollectionInput): Promise<AdminCollection[]> {
  return (await adminRequest<List>(`/collections/${slug}`, { method: "PUT", body: input })).collections;
}

/** DELETE /admin/collections/:slug: its page goes; the products stay. */
export async function deleteCollection(slug: string): Promise<AdminCollection[]> {
  return (await adminRequest<List>(`/collections/${slug}`, { method: "DELETE" })).collections;
}

/** PUT /admin/collections/order: every collection, in a new order. */
export async function reorderCollections(input: ReorderCollectionsInput): Promise<AdminCollection[]> {
  return (await adminRequest<List>("/collections/order", { method: "PUT", body: input })).collections;
}
