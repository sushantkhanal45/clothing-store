import { notFound } from "next/navigation";
import { Suspense } from "react";
import { products } from "@/features/admin/data/mock";
import { ProductForm } from "@/features/admin/views/product-form";

export const metadata = { title: "Edit product" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = products.find((p) => p.id === id);
  if (!product) notFound();
  return <ProductForm product={product} />;
}

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-surface-strong/40" />}>
      <EditProduct params={params} />
    </Suspense>
  );
}
