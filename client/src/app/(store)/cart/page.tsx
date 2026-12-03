import type { Metadata } from "next";
import { CartView } from "@/features/cart/views/cart-view";
import { getStore } from "@/features/store/services/store.service";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default async function CartPage() {
  const store = await getStore();
  return (
    <div className="container-page pt-6 pb-16 lg:pt-10 lg:pb-24">
      <h1 className="heading-display mb-6 text-display-md lg:mb-8">Your cart</h1>
      <CartView delivery={store.delivery} paymentMethods={store.paymentMethods} />
    </div>
  );
}
