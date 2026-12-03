import "server-only";
import { DEFAULT_COLLECTIONS, type Collection } from "@clothing-store/shared";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/constants/app";
import { apiGet } from "@/lib/api";

/**
 * The collections the shop shows (admin › Collections), in order: GET /api/v1/collections.
 * Hidden ones aren't included. If the API can't be reached, the starting collections are used
 * so links to them still work. Saving in the admin refreshes this straight away (cache tag "collections").
 */
export async function getCollections(): Promise<Collection[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.collections);
  const saved = await apiGet<{ collections: Collection[] }>("/api/v1/collections").catch(() => null);
  return saved?.collections ?? DEFAULT_COLLECTIONS.filter((collection) => collection.visible);
}
