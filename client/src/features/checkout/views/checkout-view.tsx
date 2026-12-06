"use client";

import {
  checkoutSchema,
  DELIVERY_ZONE_LABELS,
  DELIVERY_ZONES,
  deliveryFee,
  mobileInput,
  type CheckoutDetails,
  type CheckoutFormValues,
  type DeliverySettings,
  type DeliveryZone,
  type OrderProblem,
  type PaymentMethod,
} from "@clothing-store/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, Lock, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ROUTES } from "@/constants/routes";
import type { CartItem } from "@/features/cart/models/cart.model";
import { useCart } from "@/features/cart/view-models/use-cart";
import { ProductMedia } from "@/features/catalog/components/product-media";
import { refreshShopCache } from "@/features/store/actions/refresh-shop-cache";
import { chargeText, offeredPaymentMethods } from "@/features/store/lib/delivery-text";
import { cn } from "@/lib/cn";
import { formatNPR } from "@/lib/money";
import { useHydrated } from "@/lib/use-hydrated";
import { PlaceOrderError, placeOrder } from "../services/order.service";

type CheckoutViewProps = { delivery: DeliverySettings; paymentMethods: PaymentMethod[] };

/** The delivery charge the server quoted for this zone and subtotal, after the store changed its fees. */
type Quote = { zone: DeliveryZone; subtotal: number; fee: number };

function describeProblem(problem: OrderProblem): string {
  switch (problem.reason) {
    case "PRICE_CHANGED":
      return `${problem.name}: the price is now ${formatNPR(problem.unitPrice ?? 0)}. We've updated your cart.`;
    case "OUT_OF_STOCK":
      return problem.available
        ? `${problem.name}: only ${problem.available} left. We've reduced the quantity in your cart.`
        : `${problem.name}: just sold out in this size. We've removed it from your cart.`;
    default:
      return `${problem.name} is no longer available. We've removed it from your cart.`;
  }
}

function SubmitError({ error }: { error: { message: string; lines: string[] } }) {
  return (
    <div role="alert" className="mt-3 rounded-xs border border-danger/30 bg-danger/5 p-3 text-sm">
      <p className="font-semibold text-danger">{error.message}</p>
      {error.lines.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-foreground">
          {error.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CheckoutView({ delivery, paymentMethods }: CheckoutViewProps) {
  const cart = useCart();
  const hydrated = useHydrated();
  const router = useRouter();
  // Created on first submit (not during render) and reused for retries of this checkout.
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<{ message: string; lines: string[] } | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  // What the server said when the store's settings changed while this page was open.
  const [quote, setQuote] = useState<Quote | null>(null);
  const [offered, setOffered] = useState<PaymentMethod[] | null>(null);
  const available = offered ?? paymentMethods;

  const form = useForm<CheckoutFormValues, unknown, CheckoutDetails>({
    resolver: zodResolver(checkoutSchema),
    // No zone until the shopper picks one, so the delivery charge isn't guessed.
    defaultValues: {
      fullName: "",
      phone: "",
      address: "",
      paymentMethod: available[0] ?? "cod",
    },
    mode: "onTouched",
  });
  const { register, handleSubmit, control, setValue, formState } = form;
  const { errors, isSubmitting } = formState;

  const [zone, paymentMethod] = useWatch({ control, name: ["zone", "paymentMethod"] });
  const fee = quote && quote.zone === zone && quote.subtotal === cart.subtotal ? quote.fee : deliveryFee(cart.subtotal, zone, delivery);
  const phoneField = register("phone");
  const total = cart.subtotal + (fee ?? 0);

  // A way to pay the store has since turned off can't stay chosen.
  useEffect(() => {
    if (available.length > 0 && !available.includes(paymentMethod)) setValue("paymentMethod", available[0]!);
  }, [available, paymentMethod, setValue]);

  async function onSubmit(details: CheckoutDetails) {
    setSubmitError(null);
    const key = idempotencyKey ?? crypto.randomUUID();
    if (!idempotencyKey) setIdempotencyKey(key);
    try {
      await placeOrder(key, details, cart.items, fee);
      setRedirecting(true);
      router.push(ROUTES.orderConfirmation);
      cart.clear();
    } catch (error) {
      const problems = error instanceof PlaceOrderError ? error.problems : [];
      const change = error instanceof PlaceOrderError ? error.change : undefined;
      // Bring the cart in line with the shop, so the next attempt can succeed.
      for (const problem of problems) {
        if (problem.reason === "PRICE_CHANGED" && problem.unitPrice !== undefined) cart.setUnitPrice(problem.variantId, problem.unitPrice);
        else if (problem.reason === "OUT_OF_STOCK" && problem.available !== undefined) cart.setQuantity(problem.variantId, problem.available);
        else if (problem.reason !== "PRICE_CHANGED") cart.removeItem(problem.variantId);
      }
      const lines = problems.map(describeProblem);
      // The store changed its delivery charges or ways to pay meanwhile: show the new ones, and reload the
      // rest of the page (delivery times, footer) in the background.
      if (change?.code === "DELIVERY_CHANGED") {
        setQuote({ zone: details.zone, subtotal: cart.subtotal, fee: change.deliveryFee });
        lines.push(`Delivery is now ${change.deliveryFee === 0 ? "free" : formatNPR(change.deliveryFee)}${fee === null ? "" : ` (it was ${fee === 0 ? "free" : formatNPR(fee)})`}.`);
      } else if (change?.code === "PAYMENT_UNAVAILABLE") {
        setOffered(change.paymentMethods);
        const names = offeredPaymentMethods(change.paymentMethods).map((method) => method.label);
        lines.push(`You can choose ${names.join(" or ").toLowerCase()}.`);
      }
      if (change) void refreshShopCache("store").catch(() => undefined);
      setSubmitError({
        message: error instanceof PlaceOrderError ? error.message : "We couldn't place your order. Please try again.",
        lines,
      });
    }
  }

  if (!hydrated || redirecting) {
    return <div className="grid min-h-[50vh] place-items-center text-sm text-muted-foreground" aria-busy="true">{redirecting ? "Placing your order…" : null}</div>;
  }

  if (cart.items.length === 0) {
    return (
      <div className="grid min-h-[50vh] place-items-center py-12 text-center">
        <div className="max-w-sm">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-surface">
            <ShoppingBag aria-hidden="true" className="size-7 text-muted-foreground" strokeWidth={1.5} />
          </span>
          <h2 className="heading-display mt-5 text-display-sm">Your cart is empty</h2>
          <p className="mt-2 text-sm text-muted-foreground">Add something you love, then come back to check out.</p>
          <Link href={ROUTES.shop} className={buttonClasses({ className: "mt-6" })}>
            Browse the shop
          </Link>
        </div>
      </div>
    );
  }

  const summary = <OrderSummary items={cart.items} subtotal={cart.subtotal} fee={fee} total={total} delivery={delivery} />;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Mobile: collapsible summary at the top. */}
      <details className="group border border-border lg:hidden [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold">
          <span className="flex items-center gap-2">
            Order summary <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
          </span>
          <span className="tabular">{formatNPR(total)}</span>
        </summary>
        <div className="border-t border-border p-4">{summary}</div>
      </details>

      {/* content-start: the sections keep their own height when the order summary beside them is taller. */}
      <div className="grid content-start gap-8 lg:col-span-7">
        <FormSection title="Contact">
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Input label="Full name" autoComplete="name" error={errors.fullName?.message} {...register("fullName")} />
            <Input
              label="Mobile number"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="98XXXXXXXX"
              hint="10-digit Nepali number. We'll call or WhatsApp you to confirm."
              error={errors.phone?.message}
              {...phoneField}
              // Digits only and no more than 10 of them, as they're typed or pasted (a pasted +977 is dropped).
              onChange={(event) => {
                const digits = mobileInput(event.target.value);
                if (digits !== event.target.value) event.target.value = digits;
                return phoneField.onChange(event);
              }}
            />
          </div>
        </FormSection>

        <FormSection title="Delivery address">
          <fieldset aria-describedby={errors.zone ? "zone-error" : undefined}>
            <legend className="mb-2 text-xs font-semibold text-foreground">Where are we delivering?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {DELIVERY_ZONES.map((option) => (
                <label
                  key={option}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xs border p-4 transition-colors",
                    zone === option ? "border-foreground bg-surface" : "border-border-strong hover:border-foreground",
                  )}
                >
                  <input type="radio" value={option} className="mt-0.5 size-4 accent-[var(--accent)]" {...register("zone")} />
                  <span>
                    <span className="block text-sm font-semibold">{DELIVERY_ZONE_LABELS[option]}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground tabular">
                      {chargeText(deliveryFee(cart.subtotal, option, delivery))} ·{" "}
                      {option === "INSIDE_VALLEY" ? delivery.insideValleyTime : delivery.outsideValleyTime}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {errors.zone && (
              <p id="zone-error" className="mt-1.5 text-xs font-medium text-danger">
                {errors.zone.message}
              </p>
            )}
          </fieldset>
          <div className="mt-4">
            <Textarea
              label="Full address"
              placeholder="Tole or street, ward no., municipality, district. Add a landmark if it helps."
              autoComplete="street-address"
              rows={3}
              error={errors.address?.message}
              {...register("address")}
            />
          </div>
        </FormSection>

        <FormSection title="Payment">
          <div className="grid gap-2" role="radiogroup" aria-label="Payment method">
            {offeredPaymentMethods(available).map((method) => (
              <label
                key={method.value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xs border p-4 transition-colors",
                  paymentMethod === method.value ? "border-foreground bg-surface" : "border-border-strong hover:border-foreground",
                )}
              >
                <input type="radio" value={method.value} className="mt-0.5 size-4 accent-[var(--accent)]" {...register("paymentMethod")} />
                <span>
                  <span className="block text-sm font-semibold">{method.label}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{method.note}</span>
                </span>
              </label>
            ))}
          </div>
        </FormSection>

        {/* Mobile place-order button (desktop has it in the summary). */}
        <div className="lg:hidden">
          <PlaceOrderButton submitting={isSubmitting} total={total} />
          {submitError && <SubmitError error={submitError} />}
        </div>
      </div>

      <aside aria-label="Order summary" className="hidden lg:col-span-5 lg:block">
        <div className="sticky top-[calc(var(--header-offset)+1.5rem)] bg-surface p-6">
          <h2 className="text-base font-bold">Order summary</h2>
          <div className="mt-4">{summary}</div>
          <div className="mt-5">
            <PlaceOrderButton submitting={isSubmitting} total={total} />
            {submitError && <SubmitError error={submitError} />}
          </div>
        </div>
      </aside>
    </form>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 text-base font-bold">{title}</h2>
      {children}
    </section>
  );
}

function PlaceOrderButton({ submitting, total }: { submitting: boolean; total: number }) {
  return (
    <>
      <Button type="submit" size="lg" fullWidth disabled={submitting} className="h-12">
        <Lock aria-hidden="true" />
        {submitting ? "Placing order…" : `Place order · ${formatNPR(total)}`}
      </Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">We&apos;ll confirm your order by phone or WhatsApp before dispatch.</p>
    </>
  );
}

function OrderSummary({
  items,
  subtotal,
  fee,
  total,
  delivery,
}: {
  items: CartItem[];
  subtotal: number;
  fee: number | null;
  total: number;
  delivery: DeliverySettings;
}) {
  return (
    <div>
      {/* One column that can shrink, so a long product name is cut short instead of pushing the prices out. */}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
        {items.map((line) => (
          <li key={line.variantId} className="flex items-center gap-3">
            <span className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden bg-background">
              {line.image && <ProductMedia image={line.image} sizes="48px" />}
              <span className="absolute -top-0 -right-0 grid h-5 min-w-5 place-items-center rounded-bl-xs bg-foreground px-1 text-[0.625rem] font-bold text-background tabular">
                {line.quantity}
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{line.name}</span>
              <span className="block text-xs text-muted-foreground">
                {line.colour} · {line.size}
              </span>
            </span>
            <span className="text-sm font-semibold tabular">{formatNPR(line.unitPrice * line.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-5 grid gap-2 border-t border-border-strong pt-4 text-sm tabular">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatNPR(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Delivery</dt>
          <dd className={cn(fee === null && "text-muted-foreground", fee === 0 && "font-semibold text-success")}>
            {fee === null ? "Choose delivery area" : fee === 0 ? "Free" : formatNPR(fee)}
          </dd>
        </div>
        <div className="mt-1 flex justify-between border-t border-border-strong pt-3 text-base font-bold">
          <dt>Total</dt>
          <dd>{formatNPR(total)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        Kathmandu Valley {delivery.insideValleyTime} · rest of Nepal {delivery.outsideValleyTime}.
      </p>
    </div>
  );
}
