import { Suspense } from "react";
import { OrderDetail } from "@/features/admin/views/order-detail";

export const metadata = { title: "Order" };
// Shown only after the session check in the panel layout; see layout.tsx.
export const instant = false;

/** `id` is the order number, e.g. CS-261202-0001. */
async function Order({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderDetail orderNumber={decodeURIComponent(id)} />;
}

export default function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-surface" />}>
      <Order params={params} />
    </Suspense>
  );
}
