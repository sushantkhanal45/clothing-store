import { getProductFormOptions } from "@/features/admin/lib/product-form-options";
import { ProductForm } from "@/features/admin/views/product-form";

export const metadata = { title: "New product" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

export default async function NewProductPage() {
  // Categories and collections come from the shop's settings (server-only), so they're read here.
  return <ProductForm options={await getProductFormOptions()} />;
}
