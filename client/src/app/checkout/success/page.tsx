import type { Metadata } from "next";
import { OrderConfirmationView } from "@/features/checkout/views/order-confirmation-view";
import { getStore } from "@/features/store/services/store.service";

export const metadata: Metadata = { title: "Order confirmed", robots: { index: false } };

export default async function OrderConfirmationPage() {
  const store = await getStore();
  return (
    <div className="container-page pt-10 pb-16 lg:pt-14 lg:pb-24">
      <OrderConfirmationView storeName={store.name} social={store.social} />
    </div>
  );
}
