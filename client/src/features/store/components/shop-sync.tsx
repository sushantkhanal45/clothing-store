"use client";

import { startTransition, useEffect } from "react";
import { onShopChange } from "@/lib/shop-sync";
import { refreshShopCache } from "../actions/refresh-shop-cache";

/** Keeps an open shop tab in step with changes made in the admin in the same browser. Renders nothing. */
export function ShopSync() {
  useEffect(
    () =>
      onShopChange((part) =>
        startTransition(async () => {
          await refreshShopCache(part).catch(() => undefined);
        }),
      ),
    [],
  );
  return null;
}
