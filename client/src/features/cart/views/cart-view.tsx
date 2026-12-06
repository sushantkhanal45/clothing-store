"use client";

import { Minus, Plus, ShieldCheck, ShoppingBag, Trash2, Truck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { CART_MAX_QUANTITY } from "@/constants/app";
import { ROUTES } from "@/constants/routes";
import { ProductMedia } from "@/features/catalog/components/product-media";
import type { DeliverySettings, PaymentMethod } from "@clothing-store/shared";
import { useHydrated } from "@/lib/use-hydrated";
import { formatNPR } from "@/lib/money";
import { amountToFreeDelivery } from "@clothing-store/shared";
import { paymentShortText } from "@/features/store/lib/delivery-text";
import { useCart } from "../view-models/use-cart";

export function CartView({ delivery, paymentMethods }: { delivery: DeliverySettings; paymentMethods: PaymentMethod[] }) {
  const cart = useCart();
  const hydrated = useHydrated();
  const [confirmClear, setConfirmClear] = useState(false);

  if (!hydrated) return <div className="min-h-[50vh]" aria-busy="true" />;

  if (cart.items.length === 0) {
    return (
      <div className="grid min-h-[50vh] place-items-center py-12 text-center">
        <div className="max-w-sm">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-surface">
            <ShoppingBag aria-hidden="true" className="size-7 text-muted-foreground" strokeWidth={1.5} />
          </span>
          <h2 className="heading-display mt-5 text-display-sm">Your cart is empty</h2>
          <p className="mt-2 text-sm text-muted-foreground">Pieces you add will show up here. Take a look at what&apos;s new.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href={ROUTES.shop} className={buttonClasses()}>
              Start shopping
            </Link>
            <Link href={ROUTES.wishlist} className={buttonClasses({ variant: "secondary" })}>
              View wishlist
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const toFree = amountToFreeDelivery(cart.subtotal, delivery);

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
      <section aria-label="Cart items" className="lg:col-span-8">
        <div className="flex min-h-10 items-center justify-between gap-3 pb-3">
          <p className="text-sm text-muted-foreground tabular">
            {cart.count} {cart.count === 1 ? "item" : "items"}
          </p>
          {confirmClear ? (
            <div className="flex items-center gap-2" role="group" aria-label="Confirm clearing the cart">
              <span className="text-xs font-semibold">Remove all items?</span>
              <button
                type="button"
                onClick={() => {
                  cart.clear();
                  setConfirmClear(false);
                }}
                className="h-9 rounded-full bg-danger px-4 text-xs font-semibold text-white hover:bg-danger/90"
              >
                Yes, clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="h-9 rounded-full border border-border-strong px-4 text-xs font-semibold hover:border-foreground"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex h-9 items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-danger"
            >
              <Trash2 className="size-3.5" /> Clear cart
            </button>
          )}
        </div>
        {/* Small cards, so a cart with many pieces stays short and easy to scan. */}
        <ul className="grid gap-2">
          {cart.items.map((line) => (
            <li key={line.variantId} className="flex items-center gap-3 rounded-xs border border-border p-2.5 sm:gap-4 sm:p-3">
              <Link
                href={ROUTES.product(line.slug)}
                tabIndex={-1}
                aria-hidden="true"
                className="relative aspect-[3/4] w-14 shrink-0 overflow-hidden rounded-xs bg-surface"
              >
                {line.image && <ProductMedia image={line.image} sizes="56px" />}
              </Link>
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_6rem] sm:items-center sm:gap-4">
                <div className="min-w-0">
                  <Link href={ROUTES.product(line.slug)} className="block truncate text-sm font-semibold hover:text-accent">
                    {line.name}
                  </Link>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {line.colour} · {line.size} · <span className="tabular">{formatNPR(line.unitPrice)}</span>
                  </p>
                </div>
                {/* Phones: quantity and line total on one row under the name. Wider screens: their own columns. */}
                <div className="flex items-center justify-between gap-3 sm:contents">
                  <div className="flex h-8 items-center rounded-xs border border-border-strong" role="group" aria-label={`Quantity of ${line.name}`}>
                    <button
                      type="button"
                      onClick={() => cart.setQuantity(line.variantId, line.quantity - 1)}
                      disabled={line.quantity <= 1}
                      aria-label={`One less ${line.name}`}
                      className="grid size-8 place-items-center disabled:text-subtle-foreground"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold tabular" aria-live="polite">
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => cart.setQuantity(line.variantId, line.quantity + 1)}
                      disabled={line.quantity >= CART_MAX_QUANTITY}
                      aria-label={`One more ${line.name}`}
                      className="grid size-8 place-items-center disabled:text-subtle-foreground"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </div>
                  <p className="text-sm font-bold tabular sm:text-right">{formatNPR(line.unitPrice * line.quantity)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => cart.removeItem(line.variantId)}
                aria-label={`Remove ${line.name}`}
                title="Remove"
                className="grid size-8 shrink-0 place-items-center self-start rounded-xs text-muted-foreground hover:bg-surface hover:text-danger sm:self-center"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        <Link href={ROUTES.shop} className="mt-5 inline-block text-sm font-semibold underline underline-offset-4 hover:text-accent">
          Continue shopping
        </Link>
      </section>

      <aside aria-label="Order summary" className="lg:col-span-4">
        <div className="bg-surface p-5 lg:sticky lg:top-[calc(var(--header-offset)+1.5rem)] lg:p-6">
          <h2 className="text-base font-bold">Order summary</h2>

          {/* Only while the store offers free valley delivery (Settings › Delivery & payment). */}
          {toFree !== null && delivery.freeInsideValleyOver !== null && (
            <div className="mt-4">
              {toFree > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Add <span className="font-bold text-foreground tabular">{formatNPR(toFree)}</span> more for free delivery inside Kathmandu Valley.
                </p>
              ) : (
                <p className="text-xs font-semibold text-success">You get free delivery inside Kathmandu Valley.</p>
              )}
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-500"
                  style={{ width: `${Math.min(100, (cart.subtotal / delivery.freeInsideValleyOver) * 100)}%` }}
                />
              </div>
            </div>
          )}

          <dl className="mt-5 grid gap-2 text-sm tabular">
            <div className="flex justify-between">
              <dt>Subtotal ({cart.count} {cart.count === 1 ? "item" : "items"})</dt>
              <dd className="font-semibold">{formatNPR(cart.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <dt>Delivery</dt>
              <dd>Calculated at checkout</dd>
            </div>
            <div className="mt-2 flex justify-between border-t border-border-strong pt-3 text-base">
              <dt className="font-bold">Estimated total</dt>
              <dd className="font-bold">{formatNPR(cart.subtotal)}</dd>
            </div>
          </dl>

          <Link href={ROUTES.checkout} className={buttonClasses({ size: "lg", fullWidth: true, className: "mt-5" })}>
            Checkout
          </Link>

          <ul className="mt-5 grid gap-2 text-xs text-muted-foreground">
            <li className="flex items-center gap-2">
              <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-editorial" /> {paymentShortText(paymentMethods)}
            </li>
            <li className="flex items-center gap-2">
              <Truck aria-hidden="true" className="size-4 text-editorial" /> Valley {delivery.insideValleyTime}, rest of Nepal {delivery.outsideValleyTime}
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
