import { ProductForm } from "@/features/admin/views/product-form";

export const metadata = { title: "New product" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default function NewProductPage() {
  return <ProductForm />;
}
