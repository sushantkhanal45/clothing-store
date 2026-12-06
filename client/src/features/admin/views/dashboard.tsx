"use client";

import {
  DASHBOARD_RANGE_DAYS,
  DASHBOARD_RANGES,
  type AdminDashboard,
  type DashboardRange,
  type OrderStatus,
  type ProductImage,
} from "@clothing-store/shared";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Boxes, CheckCircle2, ChevronRight, Plus, RotateCw, ShoppingBag, Shirt, Store } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Card, PageHeader, StatusPill, rs } from "@/components/admin/ui";
import { Button, buttonClasses } from "@/components/ui/button";
import { ADMIN_ROUTES } from "@/constants/routes";
import { ProductMedia } from "@/features/catalog/components/product-media";
import { cn } from "@/lib/cn";
import { DemoProductsNotice } from "../components/demo-products-card";
import { SalesChart, SalesTable, orderCount } from "../components/sales-chart";
import { formatOrderDate, orderStatusLabel, orderStatusTone, zoneLabel } from "../lib/order-display";
import { stockSummary } from "../lib/product-display";
import { AdminApiError } from "../services/admin-api";
import { getDashboard } from "../services/admin-dashboard";
import { useAdminSession } from "../session/admin-session";

/** New orders from the shop show up without pressing Refresh. */
const REFRESH_MS = 60_000;
const isRange = (value: string | null): value is DashboardRange => DASHBOARD_RANGES.includes(value as DashboardRange);

// The store is in Nepal, so the greeting and date follow Nepal time whatever the computer says.
const hourInNepal = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kathmandu" });
const longDate = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kathmandu" });

function greeting(now: Date) {
  const hour = Number(hourInNepal.format(now));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

/**
 * `key` is the range and reload the data was loaded for: while the next one loads, the old
 * numbers stay on screen, dimmed. A failed refresh keeps them and shows the error above.
 */
type State = { data: AdminDashboard | null; key: string | null; error: string | null };

/** The admin home page (GET /admin/dashboard): what needs doing, and how sales are going. */
export function Dashboard() {
  const { admin } = useAdminSession();
  const router = useRouter();
  const params = useSearchParams();
  const rawRange = params.get("range");
  const range: DashboardRange = isRange(rawRange) ? rawRange : "7d";
  const [reloads, setReloads] = useState(0);
  const [state, setState] = useState<State>({ data: null, key: null, error: null });
  const wanted = `${range}|${reloads}`;

  useEffect(() => {
    const key = `${range}|${reloads}`;
    let controller = new AbortController();
    const load = () => {
      controller.abort();
      controller = new AbortController();
      const { signal } = controller;
      getDashboard(range, signal)
        .then((data) => setState({ data, key, error: null }))
        .catch((error: unknown) => {
          if (signal.aborted) return;
          setState((s) => ({ ...s, error: error instanceof AdminApiError ? error.message : "Couldn't load the dashboard." }));
        });
    };
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [range, reloads]);

  function reload() {
    setState((s) => ({ ...s, error: null }));
    setReloads((n) => n + 1);
  }

  function changeRange(next: DashboardRange) {
    router.replace(next === "7d" ? ADMIN_ROUTES.dashboard : `${ADMIN_ROUTES.dashboard}?range=${next}`, { scroll: false });
  }

  const { data, error } = state;
  const stale = data !== null && state.key !== wanted;
  const dim = cn("transition-opacity", stale && "opacity-60");
  const now = new Date();
  const firstName = admin.name.trim().split(/\s+/)[0];
  const today = data?.days.at(-1);
  const todayLine = today ? (today.orders ? `Today so far: ${rs(today.sales)} from ${orderCount(today.orders)}` : "No orders yet today") : null;

  return (
    <>
      <PageHeader
        title={firstName ? `${greeting(now)}, ${firstName}` : greeting(now)}
        description={[longDate.format(now), todayLine].filter(Boolean).join(" · ")}
        actions={
          <>
            <Button variant="secondary" onClick={reload}>
              <RotateCw /> Refresh
            </Button>
            <Link href={ADMIN_ROUTES.newProduct} className={buttonClasses()}>
              <Plus /> Add product
            </Link>
          </>
        }
      />
      <DemoProductsNotice />

      {error && data && (
        <div role="alert" className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-danger/30 bg-danger/5 px-5 py-3 text-sm">
          <AlertTriangle className="size-4 shrink-0 text-danger" />
          <p className="min-w-0 flex-1">
            <span className="font-semibold">Couldn&apos;t refresh the numbers.</span> <span className="text-muted-foreground">{error}</span>
          </p>
          <Button variant="secondary" size="sm" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {!data ? (
        error ? (
          <div className="grid place-items-center gap-3 rounded-md border border-border bg-background px-6 py-14 text-center">
            <p className="text-sm font-semibold">{error}</p>
            <Button variant="secondary" size="sm" onClick={reload}>
              Try again
            </Button>
          </div>
        ) : (
          <Placeholder />
        )
      ) : (
        <div aria-busy={stale} className="grid gap-6">
          <NeedsAttention data={data} className={dim} />

          <section aria-labelledby="sales-heading" className="grid gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="sales-heading" className="text-base font-bold">
                  Sales
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Today so far included, compared with the {DASHBOARD_RANGE_DAYS[data.range]} days before. Cancelled orders aren&apos;t counted.
                </p>
              </div>
              <RangeSwitch value={range} onChange={changeRange} />
            </div>
            <div className={cn("grid gap-4", dim)}>
              <StatTiles data={data} />
              <div className="grid gap-6 xl:grid-cols-3">
                <DailySales data={data} className="xl:col-span-2" />
                <BestSellers data={data} />
              </div>
            </div>
          </section>

          <div className={cn("grid gap-6 xl:grid-cols-3", dim)}>
            <RecentOrders data={data} className="xl:col-span-2" />
            <QuickActions />
          </div>
        </div>
      )}
    </>
  );
}

function RangeSwitch({ value, onChange }: { value: DashboardRange; onChange: (range: DashboardRange) => void }) {
  return (
    <div role="group" aria-label="Period" className="inline-flex rounded-sm border border-border-strong bg-background p-0.5">
      {DASHBOARD_RANGES.map((range) => (
        <button
          key={range}
          type="button"
          aria-pressed={value === range}
          onClick={() => onChange(range)}
          className={cn(
            "h-10 rounded-xs px-4 text-xs font-semibold transition-colors",
            value === range ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
          )}
        >
          Last {DASHBOARD_RANGE_DAYS[range]} days
        </button>
      ))}
    </div>
  );
}

/* ---------- Needs attention ---------- */

const WAITING: { status: OrderStatus & keyof AdminDashboard["waiting"]; hint: string }[] = [
  { status: "PENDING", hint: "to confirm" },
  { status: "CONFIRMED", hint: "to ship" },
  { status: "SHIPPED", hint: "on the way" },
];

function NeedsAttention({ data, className }: { data: AdminDashboard; className?: string }) {
  const more = data.restockTotal - data.restock.length;
  return (
    <Card title="Needs attention" className={className} bodyClassName="grid gap-6 p-5 md:grid-cols-2 md:gap-8">
      <div>
        <h3 className="mb-3 text-xs font-semibold text-muted-foreground">Orders to handle</h3>
        <ul className="grid grid-cols-3 gap-2.5">
          {WAITING.map(({ status, hint }) => (
            <li key={status}>
              <Link
                href={`${ADMIN_ROUTES.orders}?status=${status}`}
                className="flex h-full flex-col items-start gap-1.5 rounded-sm border border-border p-3 transition-colors hover:border-foreground hover:bg-surface"
              >
                <StatusPill tone={orderStatusTone(status)}>{orderStatusLabel(status)}</StatusPill>
                <span className="text-2xl font-semibold">{data.waiting[status].toLocaleString("en-IN")}</span>
                <span className="text-xs text-muted-foreground">{hint}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="mb-3 text-xs font-semibold text-muted-foreground">Running low</h3>
        {data.restock.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-success" /> None of your products are sold out or running low.
          </p>
        ) : (
          <>
            <ul className="-my-1.5">
              {data.restock.map((product) => (
                <li key={product.id}>
                  <Link href={ADMIN_ROUTES.product(product.id)} className="group flex items-center gap-3 rounded-sm py-1.5">
                    <Thumb image={product.image} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold group-hover:underline">{product.name}</span>
                      <span className={cn("flex items-center gap-1 text-xs", product.soldOut ? "text-danger" : "text-sale")}>
                        <AlertTriangle className="size-3 shrink-0" /> {stockSummary(product)}
                      </span>
                    </span>
                    <span className="text-xs font-bold underline underline-offset-4">Restock</span>
                  </Link>
                </li>
              ))}
            </ul>
            {more > 0 && (
              <Link href={`${ADMIN_ROUTES.products}?status=ACTIVE&stock=low`} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4">
                {more} more {more === 1 ? "product needs" : "products need"} stock <ChevronRight className="size-3.5" />
              </Link>
            )}
          </>
        )}
      </div>
    </Card>
  );
}

/* ---------- Sales ---------- */

function StatTiles({ data }: { data: AdminDashboard }) {
  const { totals, previous } = data;
  const days = DASHBOARD_RANGE_DAYS[data.range];
  const tiles = [
    { label: "Sales", value: rs(totals.sales), now: totals.sales, before: previous.sales, beforeText: rs(previous.sales) },
    { label: "Orders", value: totals.orders.toLocaleString("en-IN"), now: totals.orders, before: previous.orders, beforeText: String(previous.orders) },
    {
      label: "Average order",
      value: totals.orders ? rs(totals.averageOrder) : "–",
      now: totals.averageOrder,
      before: previous.averageOrder,
      beforeText: previous.orders ? rs(previous.averageOrder) : "no orders",
    },
    { label: "New customers", value: totals.newCustomers.toLocaleString("en-IN"), now: totals.newCustomers, before: previous.newCustomers, beforeText: String(previous.newCustomers) },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-md border border-border bg-background p-4 lg:p-5">
          <p className="text-xs font-semibold text-muted-foreground">{tile.label}</p>
          <p className="mt-2 text-xl font-semibold lg:text-2xl">{tile.value}</p>
          <Change now={tile.now} before={tile.before} beforeText={tile.beforeText} days={days} />
        </div>
      ))}
    </div>
  );
}

/** "+12% vs previous 7 days", or the earlier figure when there's nothing to compare with. */
function Change({ now, before, beforeText, days }: { now: number; before: number; beforeText: string; days: number }) {
  if (before === 0) {
    return <p className="mt-1.5 text-xs text-muted-foreground">Previous {days} days: {beforeText}</p>;
  }
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) {
    return <p className="mt-1.5 text-xs text-muted-foreground">About the same as the previous {days} days</p>;
  }
  const up = change > 0;
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-1 text-xs">
      <span className={cn("inline-flex items-center gap-0.5 font-semibold", up ? "text-success" : "text-danger")}>
        {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
        {up ? "+" : "−"}
        {Math.abs(change).toLocaleString("en-IN")}%
      </span>
      <span className="text-muted-foreground">vs previous {days} days</span>
    </p>
  );
}

function DailySales({ data, className }: { data: AdminDashboard; className?: string }) {
  const [asTable, setAsTable] = useState(false);
  const days = DASHBOARD_RANGE_DAYS[data.range];
  return (
    <Card
      title="Daily sales"
      description="Rupees per day, delivery included"
      className={className}
      action={
        <Button variant="ghost" size="sm" aria-pressed={asTable} onClick={() => setAsTable((on) => !on)}>
          {asTable ? "Show chart" : "Show table"}
        </Button>
      }
    >
      {asTable ? (
        <SalesTable days={data.days} today={data.today} />
      ) : (
        <SalesChart key={data.range} days={data.days} today={data.today} label={`Sales per day, last ${days} days`} />
      )}
    </Card>
  );
}

function BestSellers({ data }: { data: AdminDashboard }) {
  const days = DASHBOARD_RANGE_DAYS[data.range];
  return (
    <Card title="Best sellers" description={`Last ${days} days, by units sold`}>
      {data.topProducts.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing sold in the last {days} days yet.</p>
      ) : (
        <ol className="-my-1.5">
          {data.topProducts.map((product, index) => (
            <li key={product.id}>
              <Link href={ADMIN_ROUTES.product(product.id)} className="group flex items-center gap-3 py-1.5">
                <span className="w-4 shrink-0 text-xs font-bold text-muted-foreground">{index + 1}</span>
                <Thumb image={product.image} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold group-hover:underline">{product.name}</span>
                  <span className="block text-xs text-muted-foreground">{product.unitsSold.toLocaleString("en-IN")} sold</span>
                </span>
                <span className="text-sm font-semibold">{rs(product.sales)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

/* ---------- Orders and shortcuts ---------- */

function RecentOrders({ data, className }: { data: AdminDashboard; className?: string }) {
  const orders = data.recentOrders;
  return (
    <Card
      title="Recent orders"
      className={className}
      bodyClassName="p-0"
      action={
        <Link href={ADMIN_ROUTES.orders} className="text-xs font-bold underline underline-offset-4">
          View all
        </Link>
      }
    >
      {orders.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">No orders yet. Orders from the shop show up here.</p>
      ) : (
        <>
          {/* Phones: one line per order. */}
          <ul className="md:hidden">
            {orders.map((order) => (
              <li key={order.orderNumber} className="border-b border-border last:border-0">
                <Link href={ADMIN_ROUTES.order(order.orderNumber)} className="flex items-center gap-3 px-5 py-3.5 active:bg-surface">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-bold">{order.orderNumber}</span>
                      <StatusPill tone={orderStatusTone(order.status)}>{orderStatusLabel(order.status)}</StatusPill>
                    </span>
                    <span className="mt-0.5 block truncate text-sm">{order.customerName}</span>
                    <span className="tabular block text-xs text-muted-foreground">
                      {rs(order.total)} · {formatOrderDate(order.placedAt)}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>

          {/* Larger screens: a table. */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-5 py-2.5 font-semibold">Order</th>
                  <th className="py-2.5 font-semibold">Customer</th>
                  <th className="py-2.5 font-semibold">Total</th>
                  <th className="px-5 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.orderNumber} className="relative border-b border-border last:border-0 hover:bg-surface/50">
                    <td className="px-5 py-3">
                      {/* The link covers the whole row. */}
                      <Link href={ADMIN_ROUTES.order(order.orderNumber)} className="font-bold after:absolute after:inset-0 hover:underline">
                        {order.orderNumber}
                      </Link>
                      <p className="text-xs text-muted-foreground">{formatOrderDate(order.placedAt)}</p>
                    </td>
                    <td className="py-3">
                      <p className="font-semibold">{order.customerName}</p>
                      <p className="text-xs text-muted-foreground">{zoneLabel(order.zone)}</p>
                    </td>
                    <td className="tabular py-3 font-semibold">{rs(order.total)}</td>
                    <td className="px-5 py-3">
                      <StatusPill tone={orderStatusTone(order.status)}>{orderStatusLabel(order.status)}</StatusPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

const QUICK_ACTIONS = [
  { href: `${ADMIN_ROUTES.orders}?status=PENDING`, label: "New orders", icon: ShoppingBag },
  { href: ADMIN_ROUTES.newProduct, label: "Add product", icon: Shirt },
  { href: ADMIN_ROUTES.products, label: "Products and stock", icon: Boxes },
  { href: ADMIN_ROUTES.settings, label: "Store details", icon: Store },
];

function QuickActions() {
  return (
    <Card title="Quick actions" className="self-start">
      <div className="grid grid-cols-2 gap-2.5">
        {QUICK_ACTIONS.map(({ href, label, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className="flex flex-col items-start gap-2 rounded-sm border border-border p-3.5 text-sm font-semibold transition-colors hover:border-foreground hover:bg-surface"
          >
            <Icon className="size-4 text-accent" /> {label}
          </Link>
        ))}
      </div>
    </Card>
  );
}

/* ---------- Bits ---------- */

function Thumb({ image }: { image?: ProductImage }) {
  return (
    <span className="relative aspect-[3/4] w-10 shrink-0 overflow-hidden rounded-xs bg-surface">
      {image && <ProductMedia image={image} sizes="40px" />}
    </span>
  );
}

/** First load: grey blocks in the shape of the page. */
function Placeholder() {
  const block = "animate-pulse rounded-md bg-surface";
  return (
    <div aria-busy="true" aria-label="Loading the dashboard" className="grid gap-6">
      <div className={cn(block, "h-52")} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={cn(block, "h-28")} />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className={cn(block, "h-80 xl:col-span-2")} />
        <div className={cn(block, "h-80")} />
      </div>
    </div>
  );
}
