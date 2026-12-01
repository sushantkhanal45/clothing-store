"use client";

/* eslint-disable @next/next/no-img-element */
import { Archive, LayoutGrid, List, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, StatusPill, rs, useToast } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { PRODUCT_STATUSES, productStatusTone, products as seed, type AdminProduct } from "../data/mock";

const selectCls =
  "h-10 cursor-pointer rounded-xs border border-border-strong bg-background px-3 text-sm font-semibold focus:border-accent focus:outline-none";

/** Click a price or stock number to edit it in place. */
function InlineNumber({ value, onSave, prefix, label }: { value: number; onSave: (n: number) => void; prefix?: string; label: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const commit = () => {
    const n = Number(draft);
    if (!Number.isNaN(n) && n >= 0) onSave(n);
    setEditing(false);
  };
  if (editing)
    return (
      <input
        autoFocus
        type="number"
        min={0}
        aria-label={label}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => (e.key === "Enter" ? commit() : e.key === "Escape" && setEditing(false))}
        className="tabular h-8 w-24 rounded-xs border border-accent bg-background px-2 text-sm focus:outline-none"
      />
    );
  return (
    <button
      type="button"
      title="Click to edit"
      onClick={() => {
        setDraft(String(value));
        setEditing(true);
      }}
      className="tabular -mx-2 rounded-xs px-2 py-1 text-left font-semibold hover:bg-surface"
    >
      {prefix}
      {value.toLocaleString("en-IN")}
    </button>
  );
}

export function ProductsView() {
  const toast = useToast();
  const [items, setItems] = useState<AdminProduct[]>(seed);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [category, setCategory] = useState("All");
  const [view, setView] = useState<"table" | "grid">("table");
  const [selected, setSelected] = useState<string[]>([]);

  const categories = useMemo(() => ["All", ...new Set(seed.map((p) => p.category.split(" / ")[0]))], []);
  const filtered = items.filter(
    (p) =>
      (status === "All" || p.status === status) &&
      (category === "All" || p.category.startsWith(category)) &&
      (p.name + p.sku).toLowerCase().includes(query.toLowerCase()),
  );

  const patch = (id: string, change: Partial<AdminProduct>) => {
    setItems((l) => l.map((p) => (p.id === id ? { ...p, ...change } : p)));
    toast("Saved");
  };
  const allSelected = filtered.length > 0 && filtered.every((p) => selected.includes(p.id));
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <>
      <PageHeader
        title="Products"
        description={`${items.length} products in your catalogue`}
        actions={
          <>
            <Button variant="secondary" onClick={() => toast("Import opens here")}><Upload /> Import CSV</Button>
            <Link href="/admin/products/new" className={buttonClasses()}><Plus /> Add product</Link>
          </>
        }
      />

      <Card bodyClassName="p-0">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-border p-4">
          <div className="relative min-w-52 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or SKU"
              className="h-10 w-full rounded-xs border border-border-strong bg-background pr-3 pl-10 text-sm focus:border-accent focus:outline-none"
            />
          </div>
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls}>
            {["All", ...PRODUCT_STATUSES].map((s) => <option key={s}>{s}</option>)}
          </select>
          <div className="flex rounded-xs border border-border-strong p-0.5">
            {([["table", List], ["grid", LayoutGrid]] as const).map(([id, Icon]) => (
              <button key={id} aria-label={`${id} view`} onClick={() => setView(id)} className={cn("grid size-9 place-items-center rounded-xs", view === id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-surface")}>
                <Icon className="size-4" />
              </button>
            ))}
          </div>
        </div>

        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-accent-soft px-4 py-2.5 text-sm">
            <span className="mr-2 font-bold">{selected.length} selected</span>
            <Button size="sm" variant="secondary" onClick={() => { setItems((l) => l.map((p) => (selected.includes(p.id) ? { ...p, status: "Active" } : p))); setSelected([]); toast("Products set to Active"); }}>Set active</Button>
            <Button size="sm" variant="secondary" onClick={() => { setItems((l) => l.map((p) => (selected.includes(p.id) ? { ...p, status: "Archived" } : p))); setSelected([]); toast("Products archived"); }}><Archive /> Archive</Button>
            <Button size="sm" variant="secondary" className="text-danger" onClick={() => { setItems((l) => l.filter((p) => !selected.includes(p.id))); setSelected([]); toast("Products deleted"); }}><Trash2 /> Delete</Button>
            <button className="ml-auto text-xs font-bold underline underline-offset-4" onClick={() => setSelected([])}>Clear</button>
          </div>
        )}

        {filtered.length === 0 ? (
          <EmptyState title="No products found" description="Try a different search or clear the filters." />
        ) : view === "table" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="w-12 py-3 pl-4"><input type="checkbox" aria-label="Select all" checked={allSelected} onChange={() => setSelected(allSelected ? [] : filtered.map((p) => p.id))} className="size-4 accent-[var(--accent)]" /></th>
                  <th className="py-3 font-semibold">Product</th>
                  <th className="py-3 font-semibold">Category</th>
                  <th className="py-3 font-semibold">Price</th>
                  <th className="py-3 font-semibold">Stock</th>
                  <th className="py-3 font-semibold">Status</th>
                  <th className="py-3 pr-4 text-right font-semibold">Edit</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id} className={cn("border-b border-border last:border-0 hover:bg-surface/50", selected.includes(p.id) && "bg-accent-soft/50")}>
                    <td className="py-3 pl-4"><input type="checkbox" aria-label={`Select ${p.name}`} checked={selected.includes(p.id)} onChange={() => toggle(p.id)} className="size-4 accent-[var(--accent)]" /></td>
                    <td className="py-3">
                      <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                        <img src={p.image} alt="" className="h-14 w-11 rounded-xs bg-surface object-cover" />
                        <span><span className="block font-bold hover:underline">{p.name}</span><span className="text-xs text-muted-foreground">{p.sku}</span></span>
                      </Link>
                    </td>
                    <td className="py-3 text-muted-foreground">{p.category}</td>
                    <td className="py-3">
                      <InlineNumber label={`${p.name} price`} prefix="Rs. " value={p.price} onSave={(price) => patch(p.id, { price })} />
                      {p.originalPrice && <p className="tabular text-xs text-muted-foreground line-through">{rs(p.originalPrice)}</p>}
                    </td>
                    <td className="py-3">
                      <span className={cn(p.stock === 0 ? "text-danger" : p.stock <= 10 && "text-sale")}>
                        <InlineNumber label={`${p.name} stock`} value={p.stock} onSave={(stock) => patch(p.id, { stock, status: stock === 0 ? "Out of stock" : p.status === "Out of stock" ? "Active" : p.status })} />
                      </span>
                    </td>
                    <td className="py-3"><StatusPill tone={productStatusTone(p.status)}>{p.status}</StatusPill></td>
                    <td className="py-3 pr-4 text-right"><Link href={`/admin/products/${p.id}`} aria-label={`Edit ${p.name}`} className="inline-grid size-9 place-items-center rounded-sm hover:bg-surface"><Pencil className="size-4" /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/products/${p.id}`} className="group block">
                  <div className="relative aspect-[3/4] overflow-hidden rounded-sm bg-surface">
                    <img src={p.image} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                    <span className="absolute top-2 left-2"><StatusPill tone={productStatusTone(p.status)}>{p.status}</StatusPill></span>
                  </div>
                  <p className="mt-2 truncate text-sm font-bold">{p.name}</p>
                  <p className="tabular text-xs text-muted-foreground">{rs(p.price)} · {p.stock} in stock</p>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
          <span>Showing {filtered.length} of {items.length}</span>
          <div className="flex gap-1.5"><Button size="sm" variant="secondary" disabled>Previous</Button><Button size="sm" variant="secondary" disabled>Next</Button></div>
        </div>
      </Card>
    </>
  );
}
