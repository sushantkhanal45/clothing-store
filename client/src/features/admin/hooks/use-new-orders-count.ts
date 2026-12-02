"use client";

import { useEffect, useState } from "react";
import { listOrders } from "../services/admin-orders";

const ORDERS_CHANGED = "admin:orders-changed";
const REFRESH_MS = 60_000;

/** Tell the menu badge an order changed status, so it recounts now instead of within the minute. */
export function notifyOrdersChanged() {
  window.dispatchEvent(new Event(ORDERS_CHANGED));
}

/**
 * Orders waiting to be confirmed ("New"), for the menu badge. Rechecked every minute while
 * the tab is open (so orders from the shop show up) and straight after a status change.
 * Null until known or if it can't be loaded; the badge just stays hidden then.
 */
export function useNewOrdersCount(): number | null {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let controller = new AbortController();
    const refresh = () => {
      if (document.visibilityState === "hidden") return;
      controller.abort();
      controller = new AbortController();
      listOrders({ status: "PENDING" }, controller.signal)
        .then((list) => setCount(list.counts.PENDING))
        .catch(() => undefined);
    };

    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    window.addEventListener(ORDERS_CHANGED, refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener(ORDERS_CHANGED, refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return count;
}
