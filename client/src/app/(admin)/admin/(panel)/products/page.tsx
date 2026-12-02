import { Suspense } from "react";
import { ProductsView } from "@/features/admin/views/products-view";

export const metadata = { title: "Products" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminProductsPage() {
  // ProductsView reads the tab, search and page from the URL, which Next.js 16 requires inside <Suspense>.
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-surface" />}>
      <ProductsView />
    </Suspense>
  );
}
