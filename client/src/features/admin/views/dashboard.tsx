"use client";

/* eslint-disable @next/next/no-img-element */
import { AlertTriangle, ArrowDownRight, ArrowUpRight, FolderTree, ImageIcon, Plus, ShoppingBag, Shirt } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { Card, PageHeader, StatusPill, Tabs, rs } from "@/components/admin/ui";
import { DemoProductsNotice } from "../components/demo-products-card";
import { orderStatusTone, orderTotal, orders, products } from "../data/mock";

const STATS = [
  { label: "Revenue (30 days)", value: "Rs. 4,86,250", delta: 12.4 },
  { label: "Orders", value: "182", delta: 8.1 },
  { label: "Average order", value: "Rs. 2,672", delta: -2.3 },
  { label: "New customers", value: "47", delta: 21.0 },
];

const SERIES = {
  "7d": { labels: ["Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Tue"], values: [14, 22, 18, 31, 27, 24, 36] },
  "30d": { labels: ["W1", "W2", "W3", "W4"], values: [92, 118, 104, 142] },
} as const;

function RevenueChart({ range }: { range: keyof typeof SERIES }) {
  const { labels, values } = SERIES[range];
  const max = Math.max(...values) * 1.15;
  const w = 600;
  const h = 200;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 40) + 20, h - 24 - (v / max) * (h - 44)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h + 8}`} className="h-56 w-full" role="img" aria-label="Revenue chart (thousand rupees)">
      {[0.25, 0.5, 0.75, 1].map((t) => (
        <line key={t} x1="0" x2={w} y1={h - 24 - t * (h - 44)} y2={h - 24 - t * (h - 44)} stroke="var(--border)" strokeDasharray="3 4" />
      ))}
      <path d={`${line} L${pts.at(-1)![0]},${h - 24} L${pts[0][0]},${h - 24} Z`} fill="var(--accent)" opacity="0.08" />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
      {pts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="4" fill="var(--background)" stroke="var(--accent)" strokeWidth="2" />
          <text x={x} y={h + 4} textAnchor="middle" fontSize="11" fill="var(--muted-foreground)">{labels[i]}</text>
        </g>
      ))}
    </svg>
  );
}

export function Dashboard() {
  const [range, setRange] = useState<keyof typeof SERIES>("7d");
  const low = products.filter((p) => p.stock <= 10 && p.status !== "Archived").slice(0, 4);

  return (
    <>
      <PageHeader
        title="Good morning"
        description="Here is what's happening in your store today."
        actions={
          <Link href="/admin/products/new" className={buttonClasses()}>
            <Plus /> Add product
          </Link>
        }
      />
      <DemoProductsNotice />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {STATS.map((s) => (
          <div key={s.label} className="rounded-md border border-border bg-background p-4 lg:p-5">
            <p className="text-xs font-semibold text-muted-foreground">{s.label}</p>
            <p className="tabular mt-2 text-xl font-bold lg:text-2xl">{s.value}</p>
            <p className={`mt-1.5 flex items-center gap-1 text-xs font-semibold ${s.delta >= 0 ? "text-success" : "text-danger"}`}>
              {s.delta >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              {Math.abs(s.delta)}% <span className="font-normal text-muted-foreground">vs last period</span>
            </p>
          </div>
        ))}
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-3">
        <Card title="Sales" description="Revenue in thousands of rupees" className="xl:col-span-2" action={<div className="-mb-5 w-36"><Tabs tabs={[{ id: "7d", label: "7 days" }, { id: "30d", label: "30 days" }]} value={range} onChange={setRange} /></div>}>
          <RevenueChart range={range} />
        </Card>

        <Card title="Needs attention">
          <ul className="grid gap-4">
            <li className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-sm bg-sale-surface/20 text-sale"><ShoppingBag className="size-4" /></span>
              <div className="flex-1 text-sm"><p className="font-bold">2 orders waiting</p><p className="text-xs text-muted-foreground">Confirm and ship them today</p></div>
              <Link href="/admin/orders" className="text-xs font-bold underline underline-offset-4">Review</Link>
            </li>
            {low.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <img src={p.image} alt="" className="size-9 rounded-sm object-cover" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-bold">{p.name}</p>
                  <p className={`flex items-center gap-1 text-xs ${p.stock === 0 ? "text-danger" : "text-sale"}`}>
                    <AlertTriangle className="size-3" /> {p.stock === 0 ? "Out of stock" : `Only ${p.stock} left`}
                  </p>
                </div>
                <Link href={`/admin/products/${p.id}`} className="text-xs font-bold underline underline-offset-4">Restock</Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Recent orders" className="xl:col-span-2" bodyClassName="p-0" action={<Link href="/admin/orders" className="text-xs font-bold underline underline-offset-4">View all</Link>}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-5 py-2.5 font-semibold">Order</th>
                  <th className="py-2.5 font-semibold">Customer</th>
                  <th className="py-2.5 font-semibold">Total</th>
                  <th className="px-5 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 5).map((o) => (
                  <tr key={o.id} className="border-b border-border last:border-0 hover:bg-surface/50">
                    <td className="px-5 py-3"><Link href={`/admin/orders/${o.id}`} className="font-bold hover:underline">{o.id}</Link><p className="text-xs text-muted-foreground">{o.date}</p></td>
                    <td className="py-3">{o.customer}</td>
                    <td className="tabular py-3 font-semibold">{rs(orderTotal(o))}</td>
                    <td className="px-5 py-3"><StatusPill tone={orderStatusTone(o.status)}>{o.status}</StatusPill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid content-start gap-6">
          <Card title="Quick actions">
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { href: "/admin/products/new", label: "Add product", icon: Shirt },
                { href: "/admin/homepage", label: "Change banner", icon: ImageIcon },
                { href: "/admin/categories", label: "Add category", icon: FolderTree },
                { href: "/admin/orders", label: "View orders", icon: ShoppingBag },
              ].map(({ href, label, icon: Icon }) => (
                <Link key={label} href={href} className="flex flex-col items-start gap-2 rounded-sm border border-border p-3.5 text-sm font-semibold transition-colors hover:border-foreground hover:bg-surface">
                  <Icon className="size-4 text-accent" /> {label}
                </Link>
              ))}
            </div>
          </Card>

          <Card title="Top products" description="This month">
            <ul className="grid gap-3.5">
              {products.slice(0, 4).map((p, i) => (
                <li key={p.id} className="flex items-center gap-3">
                  <span className="w-4 text-xs font-bold text-subtle-foreground">{i + 1}</span>
                  <img src={p.image} alt="" className="size-10 rounded-sm object-cover" />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{p.name}</p><p className="text-xs text-muted-foreground">{48 - i * 9} sold</p></div>
                  <span className="tabular text-sm font-semibold">{rs(p.price)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
