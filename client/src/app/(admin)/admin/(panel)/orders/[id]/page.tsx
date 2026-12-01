import { notFound } from "next/navigation";
import { Suspense } from "react";
import { orders } from "@/features/admin/data/mock";
import { OrderDetail } from "@/features/admin/views/order-detail";

export const metadata = { title: "Order" };

async function Order({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = orders.find((o) => o.id === id);
  if (!order) notFound();
  return <OrderDetail order={order} />;
}

export default function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-surface-strong/40" />}>
      <Order params={params} />
    </Suspense>
  );
}
