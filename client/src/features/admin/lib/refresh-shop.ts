import { refreshShopCache } from "@/features/store/actions/refresh-shop-cache";
import { announceShopChange, type ShopPart } from "@/lib/shop-sync";

/**
 * After an admin change customers can see: make the shop load that part from the API again,
 * then tell this browser's open shop tabs to reload theirs.
 */
export async function refreshShop(part: ShopPart = "products"): Promise<void> {
  await refreshShopCache(part).catch(() => undefined);
  announceShopChange(part);
}
