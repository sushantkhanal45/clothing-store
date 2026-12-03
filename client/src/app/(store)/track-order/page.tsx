import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderLookupView } from "@/features/orders/views/order-lookup-view";
import { getStore } from "@/features/store/services/store.service";
import { ROUTES } from "@/constants/routes";

export const metadata: Metadata = {
  title: "Track your order",
  description: "See where your order is with your order number and the mobile number you ordered with.",
  alternates: { canonical: ROUTES.trackOrder },
};

export default async function TrackOrderPage() {
  const store = await getStore();
  return (
    <div className="container-page pt-8 pb-16 lg:pt-14 lg:pb-24">
      <div className="mx-auto max-w-2xl">
        <p className="eyebrow text-editorial">Orders</p>
        <h1 className="heading-display mt-3 text-display-lg">Track your order</h1>
        <p className="mt-4 text-[0.9375rem] text-muted-foreground">
          Enter your order number and the mobile number you ordered with to see where your order is. No account needed.
        </p>
        {/* The form reads ?order= from the address, which needs a Suspense boundary. */}
        <Suspense fallback={<div className="mt-8 h-24 animate-pulse bg-surface" />}>
          <OrderLookupView whatsapp={store.social.whatsapp} phone={store.contact.phone || undefined} />
        </Suspense>
      </div>
    </div>
  );
}
