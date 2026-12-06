"use client";

import { canChangeStatus, DELIVERY_ZONE_LABELS, nextOrderStatus, type AdminOrder, type OrderStatus } from "@clothing-store/shared";
import { ArrowLeft, Check, MapPin, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, StatusPill, rs, useToast } from "@/components/admin/ui";
import { ADMIN_ROUTES, ROUTES } from "@/constants/routes";
import { ProductMedia } from "@/features/catalog/components/product-media";
import { cn } from "@/lib/cn";
import { notifyOrdersChanged } from "../hooks/use-new-orders-count";
import {
  ORDER_ACTION_LABELS,
  ORDER_STEPS,
  customerWhatsApp,
  formatOrderDate,
  orderSourceLabel,
  orderStatusLabel,
  orderStatusTone,
  paymentLabel,
} from "../lib/order-display";
import { AdminApiError } from "../services/admin-api";
import { changeOrderStatus, getOrder } from "../services/admin-orders";

type Load = { status: "loading" } | { status: "ready"; order: AdminOrder } | { status: "missing" } | { status: "error"; message: string };

/** When each step is the right one, shown under the main button. */
const STEP_HINTS: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: "Once you've called or messaged the customer and the items are ready.",
  SHIPPED: "When it's handed to the rider or courier.",
  DELIVERED: "When the customer has it (and has paid, for cash on delivery).",
};

/** One order (GET /admin/orders/:orderNumber), with one clear button for its next step. */
export function OrderDetail({ orderNumber }: { orderNumber: string }) {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getOrder(orderNumber, controller.signal)
      .then((order) => setLoad({ status: "ready", order }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof AdminApiError && (error.status === 404 || error.status === 400)) setLoad({ status: "missing" });
        else setLoad({ status: "error", message: error instanceof AdminApiError ? error.message : "Couldn't load this order." });
      });
    return () => controller.abort();
  }, [orderNumber, reloads]);

  if (load.status === "loading") return <div className="h-96 animate-pulse rounded-md bg-surface" aria-busy="true" aria-label="Loading order" />;
  if (load.status === "missing" || load.status === "error") {
    return (
      <div className="grid place-items-center gap-3 py-20 text-center">
        <p className="font-semibold">{load.status === "missing" ? `Order ${orderNumber} wasn't found.` : load.message}</p>
        <div className="flex gap-2">
          {load.status === "error" && <Button variant="secondary" size="sm" onClick={() => setReloads((n) => n + 1)}>Try again</Button>}
          <Link href={ADMIN_ROUTES.orders} className="text-sm font-semibold underline underline-offset-4">Back to orders</Link>
        </div>
      </div>
    );
  }

  return <OrderPage order={load.order} onChange={(order) => setLoad({ status: "ready", order })} onReload={() => setReloads((n) => n + 1)} />;
}

function OrderPage({ order, onChange, onReload }: { order: AdminOrder; onChange: (order: AdminOrder) => void; onReload: () => void }) {
  const c = order.customer;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href={ADMIN_ROUTES.orders} aria-label="Back to orders" className="grid size-9 place-items-center rounded-sm border border-border-strong bg-background hover:bg-surface-strong">
          <ArrowLeft className="size-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="heading-display text-display-sm">Order {order.orderNumber}</h1>
          <p className="text-sm text-muted-foreground">
            Placed {formatOrderDate(order.placedAt)} · {orderSourceLabel(order.source)}
          </p>
        </div>
        <StatusPill tone={orderStatusTone(order.status)}>{orderStatusLabel(order.status)}</StatusPill>
      </div>

      <Progress order={order} />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        {/* On phones the next step comes first: it's what the admin opened the order for. */}
        <div className="grid gap-6 lg:order-2">
          <NextStep order={order} onChange={onChange} onReload={onReload} />
          <Card title="Customer">
            <p className="font-bold">{c.fullName}</p>
            <div className="mt-3 grid gap-2.5 text-sm text-muted-foreground">
              <a href={`tel:${c.phone}`} className="flex items-center gap-2.5 hover:text-foreground"><Phone className="size-4" /> {c.phone}</a>
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0">
                  <span className="block whitespace-pre-line break-words text-foreground">{c.address}</span>
                  <span className="block text-xs">{DELIVERY_ZONE_LABELS[c.zone]}</span>
                </span>
              </p>
            </div>
            <a
              href={customerWhatsApp(c.phone)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-xs border border-foreground text-xs font-semibold hover:bg-surface"
            >
              <MessageCircle className="size-4" /> Message on WhatsApp
            </a>
          </Card>
        </div>

        <div className="grid gap-6 lg:order-1">
          <Card title="Items" bodyClassName="p-0">
            <ul>
              {order.items.map((line) => (
                <li key={line.variantId} className="flex items-center gap-4 border-b border-border p-4 px-5">
                  <span className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-xs bg-surface">
                    {line.image && <ProductMedia image={line.image} sizes="48px" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <a href={ROUTES.product(line.slug)} target="_blank" rel="noopener noreferrer" className="block truncate font-bold hover:underline">{line.name}</a>
                    <p className="text-xs text-muted-foreground">{line.colour} · {line.size}</p>
                  </div>
                  <span className="tabular hidden text-sm text-muted-foreground sm:block">{rs(line.unitPrice)} × {line.quantity}</span>
                  <span className="tabular w-24 text-right font-semibold">
                    <span className="block text-xs font-normal text-muted-foreground sm:hidden">× {line.quantity}</span>
                    {rs(line.unitPrice * line.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="tabular grid gap-2 p-5 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{rs(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Delivery</dt><dd>{order.deliveryFee ? rs(order.deliveryFee) : "Free"}</dd></div>
              {order.discount ? <div className="flex justify-between"><dt className="text-muted-foreground">Discount</dt><dd>−{rs(order.discount)}</dd></div> : null}
              <div className="flex justify-between border-t border-border pt-3 text-base font-bold"><dt>Total</dt><dd>{rs(order.total)}</dd></div>
              <p className="text-xs text-muted-foreground">Payment: {paymentLabel(c.paymentMethod)}</p>
            </dl>
          </Card>
          <History order={order} />
        </div>
      </div>
    </>
  );
}

/** New → Confirmed → Shipped → Delivered, with the date each step happened. */
function Progress({ order }: { order: AdminOrder }) {
  const when = (status: OrderStatus) => order.statusHistory.findLast((change) => change.status === status)?.at;

  if (order.status === "CANCELLED") {
    const at = when("CANCELLED");
    return (
      <Card className="mb-6">
        <p className="text-sm font-semibold text-danger">Cancelled{at ? ` on ${formatOrderDate(at)}` : ""}. The items went back into stock.</p>
      </Card>
    );
  }

  const reached = ORDER_STEPS.indexOf(order.status);
  return (
    <Card className="mb-6">
      <ol className="grid grid-cols-4 gap-2">
        {ORDER_STEPS.map((step, i) => {
          const at = when(step);
          return (
            <li key={step} className="grid content-start gap-2">
              <div className={cn("h-1 rounded-full", i <= reached ? "bg-accent" : "bg-border")} />
              <span className={cn("flex items-center gap-1.5 text-xs font-semibold", i <= reached ? "text-foreground" : "text-subtle-foreground")}>
                {i <= reached && <Check className="hidden size-3.5 shrink-0 text-accent sm:block" />} {orderStatusLabel(step)}
              </span>
              {at && <span className="hidden text-2xs text-muted-foreground sm:block">{formatOrderDate(at)}</span>}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/**
 * The one thing to do next. The main button moves the order one step on; skipping straight to
 * Delivered and cancelling ask first, because orders never go back.
 */
function NextStep({ order, onChange, onReload }: { order: AdminOrder; onChange: (order: AdminOrder) => void; onReload: () => void }) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState<OrderStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const next = nextOrderStatus(order.status);
  const canSkipToDelivered = next !== null && next !== "DELIVERED" && canChangeStatus(order.status, "DELIVERED");
  const canCancel = canChangeStatus(order.status, "CANCELLED");

  if (!next && !canCancel) {
    return (
      <Card title="Status">
        <p className="text-sm text-muted-foreground">
          {order.status === "DELIVERED" ? "Delivered. This order is complete." : "Cancelled. Nothing more to do."}
        </p>
      </Card>
    );
  }

  async function move(status: OrderStatus) {
    setSaving(true);
    setError(null);
    try {
      const { order: updated, stockNotReturned } = await changeOrderStatus(order.orderNumber, status, note);
      onChange(updated);
      setNote("");
      setAsking(null);
      toast(status === "CANCELLED" ? cancelledMessage(stockNotReturned.length) : `Order marked ${orderStatusLabel(status).toLowerCase()}`);
      notifyOrdersChanged();
    } catch (err) {
      // The buttons only offer allowed steps, so a 409 means someone else changed the order first.
      const conflict = err instanceof AdminApiError && err.status === 409;
      setError(
        conflict
          ? "Someone else updated this order just now. It's showing the latest status; check it before trying again."
          : err instanceof AdminApiError
            ? err.message
            : "Couldn't update the order. Please try again.",
      );
      if (conflict) {
        setAsking(null);
        onReload();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Next step">
      <div className="grid gap-4">
        {asking ? (
          <div className={cn("grid gap-3 rounded-sm p-4", asking === "CANCELLED" ? "bg-danger/10" : "bg-surface")}>
            <p className="text-sm font-semibold">
              {asking === "CANCELLED"
                ? "Cancel this order? The items go back into stock. This can't be undone."
                : "Mark as delivered now, skipping the steps in between? This can't be undone."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => move(asking)}
                disabled={saving}
                className={asking === "CANCELLED" ? "bg-danger text-background hover:bg-danger/90" : undefined}
              >
                {saving ? "Saving…" : asking === "CANCELLED" ? "Yes, cancel order" : "Yes, mark delivered"}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setAsking(null)} disabled={saving}>
                {asking === "CANCELLED" ? "Keep order" : "Go back"}
              </Button>
            </div>
          </div>
        ) : (
          next && (
            <div className="grid gap-1.5">
              <Button size="lg" fullWidth onClick={() => move(next)} disabled={saving}>
                {saving ? "Saving…" : ORDER_ACTION_LABELS[next]}
              </Button>
              {STEP_HINTS[next] && <p className="text-xs text-muted-foreground">{STEP_HINTS[next]}</p>}
            </div>
          )
        )}

        <Textarea
          label="Note (optional)"
          rows={2}
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Called the customer, sent with Pathao"
          hint="Saved in the order history with the next change."
          className="min-h-16"
        />

        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}

        {!asking && (canSkipToDelivered || canCancel) && (
          <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-3 text-xs font-semibold">
            {canSkipToDelivered && (
              <button type="button" onClick={() => setAsking("DELIVERED")} className="underline underline-offset-4 hover:text-accent">
                Already delivered?
              </button>
            )}
            {canCancel && (
              <button type="button" onClick={() => setAsking("CANCELLED")} className="text-danger underline underline-offset-4">
                Cancel order
              </button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

/**
 * The toast after a cancel. Lines whose product or size was removed had nowhere to go back to;
 * the cancel's note in History names them.
 */
function cancelledMessage(notReturned: number): string {
  if (notReturned === 0) return "Order cancelled. Items are back in stock.";
  const lines = notReturned === 1 ? "1 item wasn't" : `${notReturned} items weren't`;
  return `Order cancelled. ${lines} put back in stock: see History.`;
}

/** Every change, newest first, with who made it and their note. */
function History({ order }: { order: AdminOrder }) {
  const changes = [...order.statusHistory].reverse();
  return (
    <Card title="History">
      <ol className="grid gap-4">
        {changes.map((change, i) => {
          const who = change.by ? `by ${change.by}` : change.status === "PENDING" ? "by the customer" : null;
          return (
          <li key={`${change.status}-${change.at}-${i}`} className="flex gap-3 text-sm">
            <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", i === 0 ? "bg-accent" : "bg-border-strong")} />
            <div className="min-w-0">
              <p>
                <span className="font-semibold">{change.status === "PENDING" ? "Order placed" : orderStatusLabel(change.status)}</span>
                {who && <span className="text-muted-foreground"> · {who}</span>}
              </p>
              <p className="text-xs text-muted-foreground">{formatOrderDate(change.at)}</p>
              {change.note && <p className="mt-1 whitespace-pre-line rounded-xs bg-surface px-3 py-2 text-sm">{change.note}</p>}
            </div>
          </li>
          );
        })}
      </ol>
    </Card>
  );
}
