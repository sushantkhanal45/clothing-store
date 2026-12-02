import { ProductsView } from "@/features/admin/views/products-view";

export const metadata = { title: "Products" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function AdminProductsPage() {
  return <ProductsView />;
}
