"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from "@/components/icons/brand-icons";
import { buttonClasses } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";
import { ProductMedia } from "@/features/catalog/components/product-media";
import type { SocialChannels } from "@/features/store/models/store.model";
import { formatNPR } from "@/lib/money";
import { whatsappLink } from "@/lib/social";
import { buildOrderMessage } from "../lib/order-message";
import { getLastOrder } from "../lib/last-order";
import { DELIVERY_ZONE_LABELS, PAYMENT_METHODS } from "@clothing-store/shared";

const noop = () => () => {};

/**
 * Order confirmation. The order is already saved before this page shows, so the
 * WhatsApp step is optional: it continues the conversation, it doesn't create the order.
 */
export function OrderConfirmationView({ storeName, social }: { storeName: string; social: SocialChannels }) {
  // Read once on the client; on the server there's no session storage.
  const raw = useSyncExternalStore(noop, () => JSON.stringify(getLastOrder()), () => "loading");
  if (raw === "loading") return <div className="min-h-[60vh]" aria-busy="true" />;
  const order = JSON.parse(raw) as ReturnType<typeof getLastOrder>;

  if (!order) {
    return (
      <div className="grid min-h-[50vh] place-items-center text-center">
        <div className="max-w-sm">
          <h1 className="heading-display text-display-sm">No recent order</h1>
          <p className="mt-2 text-sm text-muted-foreground">We couldn&apos;t find an order from this visit. Your cart and orders are safe.</p>
          <Link href={ROUTES.shop} className={buttonClasses({ className: "mt-6" })}>
            Continue shopping
          </Link>
        </div>
      </div>
    );
  }

  const message = buildOrderMessage(order, storeName);
  const payment = PAYMENT_METHODS.find((method) => method.value === order.customer.paymentMethod);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="text-center">
        <CheckCircle2 aria-hidden="true" className="mx-auto size-14 text-success" strokeWidth={1.5} />
        <h1 className="heading-display mt-4 text-display-md">Thank you, {order.customer.fullName.split(" ")[0]}!</h1>
        <p className="mt-2 text-[0.9375rem] text-muted-foreground">Your order has been received. We&apos;ll call or WhatsApp you shortly to confirm it.</p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm">
          Order number <span className="font-bold tabular">{order.orderNumber}</span>
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          Keep this number. You can check on your order any time on{" "}
          <Link href={ROUTES.trackOrderFor(order.orderNumber)} className="font-semibold text-foreground underline underline-offset-4 hover:text-accent">
            Track your order
          </Link>{" "}
          with this number and your mobile number.
        </p>
      </div>

      {social.whatsapp && (
        <div className="mt-8 rounded-xs border border-border p-5 text-center">
          <p className="text-sm font-semibold">Want a faster confirmation?</p>
          <p className="mt-1 text-xs text-muted-foreground">Send us your order on WhatsApp. The message is written for you.</p>
          <a
            href={whatsappLink(social.whatsapp, message)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ size: "lg", className: "mt-4 bg-[#1f8f4e] hover:bg-[#1a7a43]" })}
          >
            <WhatsAppIcon /> Continue on WhatsApp
          </a>
          {(social.instagram || social.facebook) && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span>Or message us on</span>
              {social.instagram && (
                <a href={social.instagram} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-foreground hover:text-accent">
                  <InstagramIcon className="size-4" /> Instagram
                </a>
              )}
              {social.facebook && (
                <a href={social.facebook} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-foreground hover:text-accent">
                  <FacebookIcon className="size-4" /> Facebook
                </a>
              )}
              <span className="basis-full">Include your order number {order.orderNumber}.</span>
            </div>
          )}
        </div>
      )}

      <section aria-label="Order details" className="mt-8 bg-surface p-5 lg:p-6">
        <ul className="grid gap-3">
          {order.items.map((line) => (
            <li key={line.variantId} className="flex items-center gap-3">
              <span className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden bg-background">
                {line.image && <ProductMedia image={line.image} sizes="48px" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{line.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {line.colour} · {line.size} · Qty {line.quantity}
                </span>
              </span>
              <span className="text-sm font-semibold tabular">{formatNPR(line.unitPrice * line.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-5 grid gap-2 border-t border-border-strong pt-4 text-sm tabular">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatNPR(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd>{order.deliveryFee === 0 ? "Free" : formatNPR(order.deliveryFee)}</dd>
          </div>
          <div className="flex justify-between border-t border-border-strong pt-3 text-base font-bold">
            <dt>Total</dt>
            <dd>{formatNPR(order.total)}</dd>
          </div>
        </dl>
        <div className="mt-5 grid gap-4 border-t border-border-strong pt-4 text-sm sm:grid-cols-2">
          <div>
            <p className="eyebrow text-muted-foreground">Deliver to</p>
            <p className="mt-1.5 font-semibold">{order.customer.fullName}</p>
            <p className="text-muted-foreground">{order.customer.phone}</p>
            <p className="mt-1 whitespace-pre-line break-words text-muted-foreground">{order.customer.address}</p>
            <p className="text-muted-foreground">{DELIVERY_ZONE_LABELS[order.customer.zone]}</p>
          </div>
          <div>
            <p className="eyebrow text-muted-foreground">Payment</p>
            <p className="mt-1.5 font-semibold">{payment?.label}</p>
            <p className="text-muted-foreground">{payment?.note}</p>
          </div>
        </div>
      </section>

      <div className="mt-8 text-center">
        <Link href={ROUTES.shop} className={buttonClasses({ variant: "secondary" })}>
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
