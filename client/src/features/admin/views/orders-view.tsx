"use client";

import { ChevronRight, Download, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, StatusPill, Tabs, rs, useToast } from "@/components/admin/ui";
import { ORDER_STATUSES, orderStatusTone, orderTotal, orders, type OrderStatus } from "../data/mock";

export function OrdersView() {
  const toast = useToast();
  const [tab, setTab] = useState<"All" | OrderStatus>("All");
  const [query, setQuery] = useState("");
  const count = (s: OrderStatus) => orders.filter((o) => o.status === s).length;
  const rows = orders.filter((o) => (tab === "All" || o.status === tab) && (o.id + o.customer + o.city).toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <PageHeader title="Orders" description="Confirm, ship and track customer orders." actions={<Button variant="secondary" onClick={() => toast("Export started")}><Download /> Export</Button>} />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[{ id: "All" as const, label: "All", count: orders.length }, ...ORDER_STATUSES.map((s) => ({ id: s, label: s, count: count(s) }))]}
      />
      <Card bodyClassName="p-0">
        <div className="border-b border-border p-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search order, customer or city" className="h-10 w-full rounded-xs border border-border-strong pr-3 pl-10 text-sm focus:border-accent focus:outline-none" />
          </div>
        </div>
        {rows.length === 0 ? (
          <EmptyState title="No orders here" description="Orders matching this filter will show up here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-5 py-3 font-semibold">Order</th><th className="py-3 font-semibold">Customer</th><th className="py-3 font-semibold">Items</th><th className="py-3 font-semibold">Total</th><th className="py-3 font-semibold">Payment</th><th className="py-3 font-semibold">Status</th><th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id} className="border-b border-border last:border-0 hover:bg-surface/50">
                    <td className="px-5 py-3.5"><Link href={`/admin/orders/${o.id}`} className="font-bold hover:underline">{o.id}</Link><p className="text-xs text-muted-foreground">{o.date}</p></td>
                    <td className="py-3.5"><p className="font-semibold">{o.customer}</p><p className="text-xs text-muted-foreground">{o.city}</p></td>
                    <td className="py-3.5 text-muted-foreground">{o.items.reduce((n, i) => n + i.qty, 0)}</td>
                    <td className="tabular py-3.5 font-semibold">{rs(orderTotal(o))}</td>
                    <td className="py-3.5 text-muted-foreground">{o.payment}</td>
                    <td className="py-3.5"><StatusPill tone={orderStatusTone(o.status)}>{o.status}</StatusPill></td>
                    <td className="pr-4"><Link href={`/admin/orders/${o.id}`} aria-label={`Open ${o.id}`}><ChevronRight className="size-4 text-muted-foreground" /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
