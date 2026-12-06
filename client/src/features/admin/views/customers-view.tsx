"use client";

import { CUSTOMER_SORT_LABELS, CUSTOMER_SORTS, type AdminCustomer, type AdminCustomerList, type CustomerSort } from "@clothing-store/shared";
import { ChevronLeft, ChevronRight, MessageCircle, RotateCw, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Card, EmptyState, PageHeader, StatusPill, rs } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { ADMIN_ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";
import { customerWhatsApp, zoneLabel } from "../lib/order-display";
import { AdminApiError } from "../services/admin-api";
import { listCustomers } from "../services/admin-customers";

/** `key` says which search, sort and page the result is for, so older results can be dimmed while the next loads. */
type Load = { status: "loading" } | { status: "ready"; key: string; data: AdminCustomerList } | { status: "error"; message: string };

const isSort = (value: string | null): value is CustomerSort => CUSTOMER_SORTS.includes(value as CustomerSort);
// Nepal time, whatever the computer says.
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });
const formatDay = (iso: string) => day.format(new Date(iso));
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
/** 9841234567 → 984-1234567, easier to read and to call. */
const formatPhone = (phone: string) => (phone.length === 10 ? `${phone.slice(0, 3)}-${phone.slice(3)}` : phone);
/** The orders list, searched by this customer's phone number. */
const ordersOf = (customer: AdminCustomer) => `${ADMIN_ROUTES.orders}?q=${customer.phone}`;

/**
 * Customers (GET /admin/customers): everyone who has ordered, one per phone number, since
 * checkout has no accounts. The search, sort and page live in the URL, like the orders list.
 */
export function CustomersView() {
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const rawSort = params.get("sort");
  const sort: CustomerSort = isSort(rawSort) ? rawSort : "recent";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [search, setSearch] = useState(q);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [reloads, setReloads] = useState(0);
  const wanted = `${q}|${sort}|${page}|${reloads}`;

  function go(next: { q?: string; sort?: CustomerSort; page?: number }) {
    const url = new URLSearchParams();
    const nextQ = next.q ?? q;
    const nextSort = next.sort ?? sort;
    const nextPage = next.page ?? 1;
    if (nextQ) url.set("q", nextQ);
    if (nextSort !== "recent") url.set("sort", nextSort);
    if (nextPage > 1) url.set("page", String(nextPage));
    router.replace(url.size ? `${ADMIN_ROUTES.customers}?${url}` : ADMIN_ROUTES.customers, { scroll: false });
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
    const key = `${q}|${sort}|${page}|${reloads}`;
    listCustomers({ q: q || undefined, sort, page }, controller.signal)
      .then((data) => setLoad({ status: "ready", key, data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoad({ status: "error", message: error instanceof AdminApiError ? error.message : "Couldn't load customers." });
      });
    return () => controller.abort();
  }, [q, sort, page, reloads]);

  const data = load.status === "ready" ? load.data : null;
  const stale = load.status === "ready" && load.key !== wanted;
  const summary = data?.summary;
  const lastPage = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        title="Customers"
        description={
          summary && summary.customers > 0
            ? `${summary.customers.toLocaleString("en-IN")} ${summary.customers === 1 ? "customer" : "customers"} · ${summary.returning.toLocaleString("en-IN")} ordered more than once`
            : "Everyone who orders from the shop, by phone number."
        }
        actions={
          <Button variant="secondary" onClick={() => setReloads((n) => n + 1)}>
            <RotateCw /> Refresh
          </Button>
        }
      />
      <Card bodyClassName="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <label className="relative block w-full max-w-sm">
            <span className="sr-only">Search customers</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name or phone number"
              className="h-10 w-full rounded-xs border border-border-strong pr-3 pl-10 text-sm focus:border-accent focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Sort by</span>
            <select
              value={sort}
              onChange={(e) => go({ sort: e.target.value as CustomerSort })}
              className="h-10 rounded-xs border border-border-strong bg-background px-3 text-sm font-semibold focus:border-accent focus:outline-none"
            >
              {CUSTOMER_SORTS.map((option) => (
                <option key={option} value={option}>
                  {CUSTOMER_SORT_LABELS[option]}
                </option>
              ))}
            </select>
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
          <ul aria-busy="true" aria-label="Loading customers">
            {Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="border-b border-border p-4 last:border-0">
                <div className="h-12 animate-pulse rounded-xs bg-surface" />
              </li>
            ))}
          </ul>
        ) : data.customers.length === 0 ? (
          <EmptyState
            title={q ? "No customers match your search" : "No customers yet"}
            description={q ? "Try their name or part of their phone number." : "Everyone who orders from the shop shows up here."}
          />
        ) : (
          <div aria-busy={stale} className={cn("transition-opacity", stale && "opacity-60")}>
            {/* Phones: one card per customer. */}
            <ul className="md:hidden">
              {data.customers.map((c) => (
                <li key={c.phone} className="flex items-center gap-3 border-b border-border p-4 last:border-0">
                  <Avatar name={c.name} />
                  <Link href={ordersOf(c)} className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-bold">{c.name}</span>
                      {c.orders >= 2 && <StatusPill tone="violet">Returning</StatusPill>}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {formatPhone(c.phone)} · {zoneLabel(c.zone)}
                    </span>
                    <span className="tabular mt-0.5 block text-xs">
                      {orderCount(c)} · {rs(c.spent)} · last {formatDay(c.lastOrderAt)}
                    </span>
                  </Link>
                  <WhatsAppLink customer={c} />
                </li>
              ))}
            </ul>

            {/* Larger screens: a table. */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-5 py-3 font-semibold">Customer</th>
                    <th className="py-3 font-semibold">Delivery area</th>
                    <th className="py-3 font-semibold">Orders</th>
                    <th className="py-3 font-semibold">Spent</th>
                    <th className="py-3 font-semibold">Last order</th>
                    <th className="py-3 pr-4 text-right font-semibold">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.customers.map((c) => (
                    <tr key={c.phone} className="border-b border-border last:border-0 hover:bg-surface/50">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={c.name} />
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5">
                              <span className="font-bold">{c.name}</span>
                              {c.orders >= 2 && <StatusPill tone="violet">Returning</StatusPill>}
                            </span>
                            <a href={`tel:+977${c.phone}`} className="tabular text-xs text-muted-foreground hover:underline">
                              {formatPhone(c.phone)}
                            </a>
                          </span>
                        </div>
                      </td>
                      <td className="py-3 text-muted-foreground">{zoneLabel(c.zone)}</td>
                      <td className="py-3">
                        <span className="tabular">{c.orders}</span>
                        {c.cancelled > 0 && <span className="block text-xs text-muted-foreground">{c.cancelled} cancelled</span>}
                      </td>
                      <td className="tabular py-3 font-semibold">{rs(c.spent)}</td>
                      <td className="py-3">
                        <Link href={ADMIN_ROUTES.order(c.lastOrderNumber)} className="font-semibold hover:underline">
                          {c.lastOrderNumber}
                        </Link>
                        <span className="block text-xs text-muted-foreground">
                          {formatDay(c.lastOrderAt)}
                          {c.orders + c.cancelled > 1 && ` · first ${formatDay(c.firstOrderAt)}`}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center justify-end gap-1">
                          <Link href={ordersOf(c)} className="inline-flex h-9 items-center rounded-xs border border-foreground px-3.5 text-xs font-semibold hover:bg-surface">
                            Orders
                          </Link>
                          <WhatsAppLink customer={c} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {lastPage > 1 && (
              <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm">
                <span className="tabular text-muted-foreground">
                  {(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} of {data.total}
                </span>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => go({ page: data.page - 1 })} aria-label="Previous page">
                    <ChevronLeft />
                  </Button>
                  <Button variant="secondary" size="sm" disabled={data.page >= lastPage} onClick={() => go({ page: data.page + 1 })} aria-label="Next page">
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

function orderCount(c: AdminCustomer) {
  const placed = `${c.orders} ${c.orders === 1 ? "order" : "orders"}`;
  return c.cancelled ? `${placed} (${c.cancelled} cancelled)` : placed;
}

function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">
      {initials(name)}
    </span>
  );
}

function WhatsAppLink({ customer }: { customer: AdminCustomer }) {
  return (
    <a
      href={customerWhatsApp(customer.phone)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Message ${customer.name} on WhatsApp`}
      title="Message on WhatsApp"
      className="grid size-9 shrink-0 place-items-center rounded-sm text-success hover:bg-surface"
    >
      <MessageCircle className="size-4" />
    </a>
  );
}
