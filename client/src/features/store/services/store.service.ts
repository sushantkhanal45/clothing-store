import "server-only";
import { storeConfig } from "@/config/store.config";
import type { Store } from "../models/store.model";

/**
 * Returns this storefront's configuration. Each client gets their own deployment,
 * so there is exactly one store per app.
 *
 * Reads src/config/store.config.ts. Later this can fetch GET /api/v1/store without changing callers.
 */
export async function getStore(): Promise<Store> {
  "use cache";
  return storeConfig;
}
