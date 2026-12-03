import type { Metadata } from "next";
import Link from "next/link";
import { ROUTES } from "@/constants/routes";
import { CheckoutView } from "@/features/checkout/views/checkout-view";
import { getStore } from "@/features/store/services/store.service";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const store = await getStore();
  return (
    <div className="container-page pt-6 pb-16 lg:pt-10 lg:pb-24">
      <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
        <Link href={ROUTES.cart} className="hover:text-foreground">
          ← Back to cart
        </Link>
      </nav>
      <h1 className="heading-display mt-2 mb-6 text-display-md lg:mb-8">Checkout</h1>
      <CheckoutView delivery={store.delivery} paymentMethods={store.paymentMethods} />
    </div>
  );
}
