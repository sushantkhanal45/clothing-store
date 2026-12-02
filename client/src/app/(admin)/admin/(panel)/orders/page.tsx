import { Suspense } from "react";
import { OrdersView } from "@/features/admin/views/orders-view";

export const metadata = { title: "Orders" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminOrdersPage() {
  // OrdersView reads the tab, search and page from the URL, which Next.js 16 requires inside <Suspense>.
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-surface" />}>
      <OrdersView />
    </Suspense>
  );
}
