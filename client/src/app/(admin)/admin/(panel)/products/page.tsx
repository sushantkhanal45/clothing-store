import { Suspense } from "react";
import { getProductFormOptions } from "@/features/admin/lib/product-form-options";
import { ProductsView } from "@/features/admin/views/products-view";

export const metadata = { title: "Products" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

async function Products() {
  // The shop's categories (server-only settings) are the codes the bulk import accepts, and its template lists.
  const { categories } = await getProductFormOptions();
  return <ProductsView categories={categories.map(({ slug, name, department }) => ({ slug, name, department }))} />;
}

export default function AdminProductsPage() {
  // ProductsView reads the tab, search and page from the URL, which Next.js 16 requires inside <Suspense>.
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-surface" />}>
      <Products />
    </Suspense>
  );
}
