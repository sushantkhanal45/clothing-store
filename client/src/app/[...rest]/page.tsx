import type { Metadata } from "next";
import { ComingSoonView } from "@/features/store/views/coming-soon-view";

export const metadata: Metadata = { title: "Coming soon", robots: { index: false } };

/**
 * Temporary catch-all for storefront routes scheduled in later phases
 * (shop, product, category, collection, search, cart, checkout, wishlist, about, contact, policies).
 * Each real route added under app/ takes precedence over this one automatically.
 */
export default function PlannedRoutePage() {
  return <ComingSoonView />;
}
