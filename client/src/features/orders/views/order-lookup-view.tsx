"use client";

import { PAYMENT_METHODS, type OrderLookup } from "@clothing-store/shared";
import { Check, Phone, Search, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { WhatsAppIcon } from "@/components/icons/brand-icons";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductMedia } from "@/features/catalog/components/product-media";
import { getLastOrder } from "@/features/checkout/services/order.service";
import { cn } from "@/lib/cn";
import { formatNPR } from "@/lib/money";
import { whatsappLink } from "@/lib/social";
import { ORDER_STATUS_FOR_SHOPPER, orderProgress, type ProgressStep } from "../lib/order-progress";
import { lookupOrder, OrderLookupError } from "../services/order-lookup.service";

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kathmandu" });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kathmandu" });

const noop = () => () => {};

type Lookup = { status: "idle" | "loading" } | { status: "found"; order: OrderLookup } | { status: "error"; message: string; field?: "orderNumber" | "phone" };

/**
 * Track your order. Shoppers have no accounts, so an order is found with its number and the
 * mobile number it was placed with. The order number comes from `?order=` (the confirmation
 * page links here); an order placed in this browser tab fills in both.
 */
export function OrderLookupView({ whatsapp, phone }: { whatsapp?: string; phone?: string }) {
  const params = useSearchParams();
  // The last order placed in this tab (session storage), read on the client only.
  const last = useSyncExternalStore(
    noop,
    () => {
      const order = getLastOrder();
      return order ? `${order.orderNumber}|${order.customer.phone}` : "";
    },
    () => "",
  );
  // Until the page is interactive, a press would send the form the browser's way, with the
  // phone number in the address bar. The button (and Enter) only work once this is true.
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const [lastNumber = "", lastPhone = ""] = last.split("|");
  const fromLink = params.get("order")?.trim() ?? "";
  const defaults = { orderNumber: fromLink || lastNumber, phone: !fromLink || fromLink === lastNumber ? lastPhone : "" };

  const [lookup, setLookup] = useState<Lookup>({ status: "idle" });
  const resultRef = useRef<HTMLElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = { orderNumber: String(form.get("orderNumber") ?? ""), phone: String(form.get("phone") ?? "") };
    if (!input.orderNumber.trim() || !input.phone.trim()) {
      return setLookup({ status: "error", message: "Enter both your order number and your mobile number.", field: input.orderNumber.trim() ? "phone" : "orderNumber" });
    }
    setLookup({ status: "loading" });
    try {
      const order = await lookupOrder(input);
      setLookup({ status: "found", order });
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (error) {
      setLookup(
        error instanceof OrderLookupError
          ? { status: "error", message: error.message, field: error.field }
          : { status: "error", message: "Something went wrong. Please try again." },
      );
    }
  }

  const fieldError = (field: "orderNumber" | "phone") => (lookup.status === "error" && lookup.field === field ? lookup.message : undefined);

  return (
    <>
      {/* Remounted when this tab's last order is read, so its details fill the empty fields. */}
      <form key={last} onSubmit={submit} noValidate className="mt-8 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <Input
          name="orderNumber"
          label="Order number"
          defaultValue={defaults.orderNumber}
          placeholder="CS-261203-0001"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          error={fieldError("orderNumber")}
          hint="On your order confirmation"
        />
        <Input
          name="phone"
          type="tel"
          label="Mobile number"
          defaultValue={defaults.phone}
          placeholder="98XXXXXXXX"
          inputMode="tel"
          autoComplete="tel"
          error={fieldError("phone")}
          hint="The one you ordered with"
        />
        <Button type="submit" size="md" disabled={!ready || lookup.status === "loading"} className="sm:mt-[1.375rem]">
          <Search /> {lookup.status === "loading" ? "Finding…" : "Find my order"}
        </Button>
      </form>

      {lookup.status === "error" && !lookup.field && (
        <p role="alert" className="mt-4 rounded-xs border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger">
          {lookup.message}
        </p>
      )}

      {lookup.status === "found" && (
        <section ref={resultRef} aria-live="polite" aria-label={`Order ${lookup.order.orderNumber}`} className="mt-10 scroll-mt-[calc(var(--header-offset)+1rem)]">
          <OrderResult order={lookup.order} whatsapp={whatsapp} phone={phone} />
        </section>
      )}
    </>
  );
}

function OrderResult({ order, whatsapp, phone }: { order: OrderLookup; whatsapp?: string; phone?: string }) {
  const status = ORDER_STATUS_FOR_SHOPPER[order.status];
  const payment = PAYMENT_METHODS.find((method) => method.value === order.paymentMethod);
  const steps = orderProgress(order);

  return (
    <div className="grid gap-6">
      <div className="border border-border p-5 lg:p-6">
        <p className="text-xs text-muted-foreground">
          Order <span className="tabular font-bold text-foreground">{order.orderNumber}</span> · placed {day.format(new Date(order.placedAt))}
        </p>
        {/* Not cn(): tailwind-merge takes text-display-sm for a colour and would drop it for text-danger. */}
        <h2 className={`heading-display mt-2 text-display-sm ${order.status === "CANCELLED" ? "text-danger" : ""}`}>{status.label}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {order.firstName ? `Hi ${order.firstName}. ` : ""}
          {status.message}
        </p>
        <ol className="mt-6 grid gap-3 sm:auto-cols-fr sm:grid-flow-col sm:gap-2">
          {steps.map((step) => (
            <Step key={step.status} step={step} />
          ))}
        </ol>
      </div>

      <div className="bg-surface p-5 lg:p-6">
        <ul className="grid gap-3">
          {order.items.map((line, i) => (
            <li key={`${line.slug}-${line.colour}-${line.size}-${i}`} className="flex items-center gap-3">
              <span className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden bg-background">{line.image && <ProductMedia image={line.image} sizes="48px" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{line.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {line.colour} · {line.size} · Qty {line.quantity}
                </span>
              </span>
              <span className="tabular text-sm font-semibold">{formatNPR(line.unitPrice * line.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="tabular mt-5 grid gap-2 border-t border-border-strong pt-4 text-sm">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatNPR(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd>{order.deliveryFee === 0 ? "Free" : formatNPR(order.deliveryFee)}</dd>
          </div>
          {order.discount ? (
            <div className="flex justify-between">
              <dt>Discount</dt>
              <dd>−{formatNPR(order.discount)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-border-strong pt-3 text-base font-bold">
            <dt>Total</dt>
            <dd>{formatNPR(order.total)}</dd>
          </div>
        </dl>
        <dl className="mt-5 grid gap-4 border-t border-border-strong pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold text-muted-foreground">Delivering to</dt>
            <dd className="mt-0.5">{order.deliveryArea}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted-foreground">Payment</dt>
            <dd className="mt-0.5">{payment?.label ?? order.paymentMethod}</dd>
          </div>
        </dl>
      </div>

      {(whatsapp || phone) && (
        <div className="border border-border p-5 text-center">
          <p className="text-sm font-semibold">Questions about this order?</p>
          <p className="mt-1 text-xs text-muted-foreground">We update your order by hand as it moves along. Message or call us with order number {order.orderNumber}.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {whatsapp && (
              <a
                href={whatsappLink(whatsapp, `Hi! I'd like to ask about my order ${order.orderNumber}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses({ className: "bg-[#1f8f4e] hover:bg-[#1a7a43]" })}
              >
                <WhatsAppIcon /> WhatsApp us
              </a>
            )}
            {phone && (
              <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={buttonClasses({ variant: "secondary" })}>
                <Phone /> Call {phone}
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const stepStyles: Record<ProgressStep["state"], string> = {
  done: "border-foreground",
  current: "border-accent",
  upcoming: "border-border text-muted-foreground",
  cancelled: "border-danger text-danger",
};

function Step({ step }: { step: ProgressStep }) {
  return (
    <li aria-current={step.state === "current" ? "step" : undefined} className={cn("border-l-4 pl-3 sm:border-t-4 sm:border-l-0 sm:pt-2.5 sm:pl-0", stepStyles[step.state])}>
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        {step.state === "done" && <Check aria-hidden="true" className="size-3.5" />}
        {step.state === "cancelled" && <X aria-hidden="true" className="size-3.5" />}
        {step.label}
        <span className="sr-only">{step.state === "done" ? " (done)" : step.state === "current" ? " (now)" : step.state === "upcoming" ? " (still to come)" : ""}</span>
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">{step.at ? when.format(new Date(step.at)) : step.state === "current" ? "Now" : " "}</p>
    </li>
  );
}
