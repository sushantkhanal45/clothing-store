"use client";

import {
  ORDER_STATUSES,
  type AdminOrderList,
  type OrderStatus,
} from "@clothing-store/shared";
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Search,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ADMIN_ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";
import {
  Card,
  EmptyState,
  PageHeader,
  StatusPill,
  Tabs,
  rs,
} from "@/components/admin/ui";
import {
  formatOrderDate,
  orderStatusLabel,
  orderStatusTone,
  paymentLabel,
  zoneLabel,
} from "../lib/order-display";
import { AdminApiError } from "../services/admin-api";
import { listOrders } from "../services/admin-orders";

type Tab = "ALL" | OrderStatus;
/** `key` says which tab, search and page the result is for, so older results can be dimmed while the next load. */
type Load =
  | { status: "loading" }
  | { status: "ready"; key: string; data: AdminOrderList }
  | { status: "error"; message: string };

const isStatus = (value: string | null): value is OrderStatus =>
  ORDER_STATUSES.includes(value as OrderStatus);

/**
 * Orders list (GET /admin/orders). The tab, search and page live in the URL, so the
 * browser's back button from an order returns to the same view.
 */
export function OrdersView() {
  const router = useRouter();
  const params = useSearchParams();
  const rawStatus = params.get("status");
  const tab: Tab = isStatus(rawStatus) ? rawStatus : "ALL";
  const q = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [search, setSearch] = useState(q);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [reloads, setReloads] = useState(0);

  function go(next: { tab?: Tab; q?: string; page?: number }) {
    const url = new URLSearchParams();
    const nextTab = next.tab ?? tab;
    const nextQ = next.q ?? q;
    const nextPage = next.page ?? 1;
    if (nextTab !== "ALL") url.set("status", nextTab);
    if (nextQ) url.set("q", nextQ);
    if (nextPage > 1) url.set("page", String(nextPage));
    router.replace(
      url.size ? `${ADMIN_ROUTES.orders}?${url}` : ADMIN_ROUTES.orders,
      { scroll: false },
    );
  }

  // Search as the admin types, once they pause.
  useEffect(() => {
    const value = search.trim();
    if (value === q) return;
    const timer = setTimeout(() => go({ q: value }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed text should restart the timer
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    const key = `${tab}|${q}|${page}|${reloads}`;
    listOrders(
      { status: tab === "ALL" ? undefined : tab, q: q || undefined, page },
      controller.signal,
    )
      .then((data) => setLoad({ status: "ready", key, data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoad({
          status: "error",
          message:
            error instanceof AdminApiError
              ? error.message
              : "Couldn't load orders.",
        });
      });
    return () => controller.abort();
  }, [tab, q, page, reloads]);

  const data = load.status === "ready" ? load.data : null;
  const stale =
    load.status === "ready" && load.key !== `${tab}|${q}|${page}|${reloads}`;
  const counts = data?.counts;
  const tabs = [
    { id: "ALL" as const, label: "All", count: counts?.ALL },
    ...ORDER_STATUSES.map((s) => ({
      id: s,
      label: orderStatusLabel(s),
      count: counts?.[s],
    })),
  ];
  const lastPage = data
    ? Math.max(1, Math.ceil(data.total / data.pageSize))
    : 1;

  return (
    <>
      <PageHeader
        title="Orders"
        description="Open an order to confirm, ship or deliver it."
        actions={
          <>
            <Button onClick={() => router.push(ADMIN_ROUTES.newOrder)}>
              <Plus />
              Create order
            </Button>

            <Button
              variant="secondary"
              onClick={() => setReloads((n) => n + 1)}
            >
              <RotateCw />
              Refresh
            </Button>
          </>
        }
      />
      <Tabs value={tab} onChange={(id) => go({ tab: id })} tabs={tabs} />
      <Card bodyClassName="p-0">
        <div className="border-b border-border p-4">
          <label className="relative block max-w-sm">
            <span className="sr-only">Search orders</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order number, name or phone"
              className="h-10 w-full rounded-xs border border-border-strong pr-3 pl-10 text-sm focus:border-accent focus:outline-none"
            />
          </label>
        </div>

        {load.status === "error" ? (
          <div className="grid place-items-center gap-3 px-6 py-14 text-center">
            <p className="text-sm font-semibold">{load.message}</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setLoad({ status: "loading" });
                setReloads((n) => n + 1);
              }}
            >
              Try again
            </Button>
          </div>
        ) : !data ? (
          <ul aria-busy="true" aria-label="Loading orders">
            {Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="border-b border-border p-4 last:border-0">
                <div className="h-10 animate-pulse rounded-xs bg-surface" />
              </li>
            ))}
          </ul>
        ) : data.orders.length === 0 ? (
          <EmptyState
            title={
              q
                ? "No orders match your search"
                : tab === "ALL"
                  ? "No orders yet"
                  : `No ${orderStatusLabel(tab).toLowerCase()} orders`
            }
            description={
              q
                ? "Try the order number, the customer's name or their phone number."
                : "New orders from the shop will show up here."
            }
          />
        ) : (
          <div
            aria-busy={stale}
            className={cn("transition-opacity", stale && "opacity-60")}
          >
            {/* Phones: one card per order. */}
            <ul className="md:hidden">
              {data.orders.map((o) => (
                <li
                  key={o.orderNumber}
                  className="border-b border-border last:border-0"
                >
                  <Link
                    href={ADMIN_ROUTES.order(o.orderNumber)}
                    className="flex items-center gap-3 p-4 active:bg-surface"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{o.orderNumber}</span>
                        <StatusPill tone={orderStatusTone(o.status)}>
                          {orderStatusLabel(o.status)}
                        </StatusPill>
                      </div>
                      <p className="mt-1 truncate text-sm">
                        {o.customerName} · {zoneLabel(o.zone)}
                      </p>
                      <p className="tabular mt-0.5 text-xs text-muted-foreground">
                        {rs(o.total)} · {o.itemCount}{" "}
                        {o.itemCount === 1 ? "item" : "items"} ·{" "}
                        {formatOrderDate(o.placedAt)}
                      </p>
                    </div>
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
                    <th className="px-5 py-3 font-semibold">Order</th>
                    <th className="py-3 font-semibold">Customer</th>
                    <th className="py-3 font-semibold">Items</th>
                    <th className="py-3 font-semibold">Total</th>
                    <th className="py-3 font-semibold">Payment</th>
                    <th className="py-3 font-semibold">Status</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {data.orders.map((o) => (
                    <tr
                      key={o.orderNumber}
                      className="relative border-b border-border last:border-0 hover:bg-surface/50"
                    >
                      <td className="px-5 py-3.5">
                        {/* The link covers the whole row. */}
                        <Link
                          href={ADMIN_ROUTES.order(o.orderNumber)}
                          className="font-bold after:absolute after:inset-0 hover:underline"
                        >
                          {o.orderNumber}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {formatOrderDate(o.placedAt)}
                        </p>
                      </td>
                      <td className="py-3.5">
                        <p className="font-semibold">{o.customerName}</p>
                        <p className="text-xs text-muted-foreground">
                          {o.phone} · {zoneLabel(o.zone)}
                        </p>
                      </td>
                      <td className="py-3.5 text-muted-foreground">
                        {o.itemCount}
                      </td>
                      <td className="tabular py-3.5 font-semibold">
                        {rs(o.total)}
                      </td>
                      <td className="py-3.5 text-muted-foreground">
                        {paymentLabel(o.paymentMethod)}
                      </td>
                      <td className="py-3.5">
                        <StatusPill tone={orderStatusTone(o.status)}>
                          {orderStatusLabel(o.status)}
                        </StatusPill>
                      </td>
                      <td className="pr-4">
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {lastPage > 1 && (
              <nav
                aria-label="Pages"
                className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm"
              >
                <span className="tabular text-muted-foreground">
                  {(data.page - 1) * data.pageSize + 1}–
                  {Math.min(data.page * data.pageSize, data.total)} of{" "}
                  {data.total}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={data.page <= 1}
                    onClick={() => go({ page: data.page - 1 })}
                    aria-label="Previous page"
                  >
                    <ChevronLeft />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={data.page >= lastPage}
                    onClick={() => go({ page: data.page + 1 })}
                    aria-label="Next page"
                  >
                    <ChevronRight />
                  </Button>
                </div>
              </nav>
            )}
          </div>
        )}
      </Card>
    </>
  );
}
