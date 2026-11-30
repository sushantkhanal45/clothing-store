import "server-only";
import { demoStore } from "@/data/demo/store";
import type { Store } from "../models/store.model";

/**
 * Returns this storefront's configuration. Each client gets their own deployment,
 * so there is exactly one store per app.
 *
 * Reads demo data for now; later this fetches GET /api/v1/store without changing callers.
 */
export async function getStore(): Promise<Store> {
  "use cache";
  return demoStore;
}
