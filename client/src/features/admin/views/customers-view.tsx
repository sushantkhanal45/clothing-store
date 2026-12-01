"use client";

import { Download, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, rs, useToast } from "@/components/admin/ui";
import { customers } from "../data/mock";

export function CustomersView() {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const rows = customers.filter((c) => (c.name + c.email + c.city).toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <PageHeader title="Customers" description={`${customers.length} customers`} actions={<Button variant="secondary" onClick={() => toast("Export started")}><Download /> Export</Button>} />
      <Card bodyClassName="p-0">
        <div className="border-b border-border p-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email or city" className="h-10 w-full rounded-xs border border-border-strong pr-3 pl-10 text-sm focus:border-accent focus:outline-none" />
          </div>
        </div>
        {rows.length === 0 ? <EmptyState title="No customers found" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="text-xs text-muted-foreground"><tr className="border-b border-border"><th className="px-5 py-3 font-semibold">Customer</th><th className="py-3 font-semibold">City</th><th className="py-3 font-semibold">Orders</th><th className="py-3 font-semibold">Total spent</th><th className="px-5 py-3 font-semibold">Joined</th></tr></thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className="border-b border-border last:border-0 hover:bg-surface/50">
                    <td className="px-5 py-3.5"><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">{c.name.split(" ").map((n) => n[0]).join("")}</span><span><span className="block font-bold">{c.name}</span><span className="text-xs text-muted-foreground">{c.email} · {c.phone}</span></span></div></td>
                    <td className="py-3.5 text-muted-foreground">{c.city}</td>
                    <td className="py-3.5">{c.orders}</td>
                    <td className="tabular py-3.5 font-semibold">{rs(c.spent)}</td>
                    <td className="px-5 py-3.5 text-muted-foreground">{c.joined}</td>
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
