import { Suspense } from "react";
import { getProductFormOptions } from "@/features/admin/lib/product-form-options";
import { ProductEditor } from "@/features/admin/views/product-form";

export const metadata = { title: "Edit product" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, options] = await Promise.all([params, getProductFormOptions()]);
  return <ProductEditor id={id} options={options} />;
}

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-surface" />}>
      <EditProduct params={params} />
    </Suspense>
  );
}
