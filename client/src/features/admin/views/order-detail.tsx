"use client";

/* eslint-disable @next/next/no-img-element */
import { ArrowLeft, Check, MapPin, MessageCircle, Phone, Printer } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, StatusPill, rs, useToast } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { ORDER_STATUSES, orderStatusTone, orderTotal, type AdminOrder, type OrderStatus } from "../data/mock";

const STEPS: OrderStatus[] = ["Pending", "Confirmed", "Shipped", "Delivered"];

export function OrderDetail({ order }: { order: AdminOrder }) {
  const toast = useToast();
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const subtotal = order.items.reduce((s, i) => s + i.price * i.qty, 0);
  const stepIndex = STEPS.indexOf(status);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href="/admin/orders" aria-label="Back to orders" className="grid size-9 place-items-center rounded-sm border border-border-strong bg-background hover:bg-surface-strong"><ArrowLeft className="size-4" /></Link>
        <div className="flex-1">
          <h1 className="heading-display text-display-sm">Order {order.id}</h1>
          <p className="text-sm text-muted-foreground">{order.date}</p>
        </div>
        <StatusPill tone={orderStatusTone(status)}>{status}</StatusPill>
        <Button variant="secondary" onClick={() => toast("Invoice opens for printing")}><Printer /> Invoice</Button>
      </div>

      <Card className="mb-6">
        {status === "Cancelled" ? (
          <p className="text-sm font-semibold text-danger">This order was cancelled.</p>
        ) : (
          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((s, i) => (
              <li key={s} className="grid gap-2">
                <div className={cn("h-1 rounded-full", i <= stepIndex ? "bg-accent" : "bg-border")} />
                <span className={cn("flex items-center gap-1.5 text-xs font-semibold", i <= stepIndex ? "text-foreground" : "text-subtle-foreground")}>
                  {i <= stepIndex && <Check className="size-3.5 text-accent" />} {s}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="grid gap-6">
          <Card title="Items" bodyClassName="p-0">
            <ul>
              {order.items.map((i) => (
                <li key={i.name + i.variant} className="flex items-center gap-4 border-b border-border p-4 px-5">
                  <img src={i.image} alt="" className="h-16 w-12 rounded-xs bg-surface object-cover" />
                  <div className="min-w-0 flex-1"><p className="truncate font-bold">{i.name}</p><p className="text-xs text-muted-foreground">{i.variant}</p></div>
                  <span className="tabular text-sm text-muted-foreground">{rs(i.price)} × {i.qty}</span>
                  <span className="tabular w-24 text-right font-semibold">{rs(i.price * i.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="tabular grid gap-2 p-5 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{rs(subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Delivery</dt><dd>{order.delivery ? rs(order.delivery) : "Free"}</dd></div>
              <div className="flex justify-between border-t border-border pt-3 text-base font-bold"><dt>Total</dt><dd>{rs(orderTotal(order))}</dd></div>
              <p className="text-xs text-muted-foreground">Paid by {order.payment}</p>
            </dl>
          </Card>
          <Card title="Internal notes"><Textarea label="Note" rows={3} placeholder="Only your team can see this." /><Button size="sm" className="mt-3" onClick={() => toast("Note saved")}>Save note</Button></Card>
        </div>

        <div className="grid gap-6">
          <Card title="Update status">
            <div className="grid gap-3">
              <Select label="Status" options={ORDER_STATUSES} value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)} />
              <Button onClick={() => toast(`Order marked ${status}`)}>Save status</Button>
            </div>
          </Card>
          <Card title="Customer">
            <p className="font-bold">{order.customer}</p>
            <div className="mt-3 grid gap-2.5 text-sm text-muted-foreground">
              <p className="flex items-center gap-2.5"><Phone className="size-4" /> {order.phone}</p>
              <p className="flex items-start gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0" /> {order.address}, {order.city}</p>
            </div>
            <Button variant="secondary" size="sm" className="mt-4" fullWidth onClick={() => toast("WhatsApp opens")}><MessageCircle /> Message on WhatsApp</Button>
          </Card>
        </div>
      </div>
    </>
  );
}
