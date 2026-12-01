"use client";

import { ArrowLeft, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, Field, ImageUploader, StatusPill, Toggle, rs, useToast } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { categories, collections, productStatusTone, type AdminProduct, type ProductStatus } from "../data/mock";

const SIZE_PRESETS = ["XS", "S", "M", "L", "XL", "XXL"];
const FLAGS = [
  ["newArrival", "New arrival", "Shows the “New” label"],
  ["bestSeller", "Best seller", "Appears in best-seller rows"],
  ["trending", "Trending", "Appears in trending rows"],
  ["featured", "Featured", "Shown on the homepage"],
  ["onSale", "On sale", "Shows the sale price and label"],
] as const;
const categoryOptions = categories.flatMap((c) => [c.name, ...c.children.map((k) => `${c.name} / ${k.name}`)]);

type Colour = { name: string; hex: string };

export function ProductForm({ product }: { product?: AdminProduct }) {
  const toast = useToast();
  const isEdit = Boolean(product);
  const [name, setName] = useState(product?.name ?? "");
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? "Draft");
  const [price, setPrice] = useState(product?.price ?? 0);
  const [original, setOriginal] = useState(product?.originalPrice ?? 0);
  const [flags, setFlags] = useState<Record<string, boolean>>({ newArrival: !isEdit, bestSeller: false, trending: false, featured: false, onSale: Boolean(product?.originalPrice) });
  const [colours, setColours] = useState<Colour[]>(isEdit ? [{ name: "Sand", hex: "#D8C6A8" }, { name: "Black", hex: "#232323" }] : []);
  const [sizes, setSizes] = useState<string[]>(isEdit ? ["S", "M", "L", "XL"] : []);
  const [draftColour, setDraftColour] = useState<Colour>({ name: "", hex: "#6d3ccb" });
  const [customSize, setCustomSize] = useState("");
  const [stock, setStock] = useState<Record<string, number>>({});
  const [details, setDetails] = useState<string[]>(isEdit ? ["100% natural fabric", "Regular fit", "Machine wash cold"] : [""]);
  const [inCollections, setInCollections] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>(isEdit ? ["summer", "cotton"] : []);
  const [tagDraft, setTagDraft] = useState("");

  const variants = useMemo(() => colours.flatMap((c) => sizes.map((s) => ({ key: `${c.name}-${s}`, colour: c, size: s }))), [colours, sizes]);
  const totalStock = variants.reduce((sum, v) => sum + (stock[v.key] ?? (isEdit ? 8 : 0)), 0);
  const discount = original > price && price > 0 ? Math.round((1 - price / original) * 100) : 0;

  const save = (label: string) => toast(label);

  return (
    <>
      {/* Sticky action bar */}
      <div className="sticky top-16 z-10 -mx-4 mb-6 flex flex-wrap items-center gap-3 border-b border-border bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <Link href="/admin/products" aria-label="Back to products" className="grid size-9 place-items-center rounded-sm border border-border-strong bg-background hover:bg-surface-strong"><ArrowLeft className="size-4" /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold">{name || "New product"}</h1>
          <StatusPill tone={productStatusTone(status)}>{status}</StatusPill>
        </div>
        <Link href="/admin/products" className="hidden h-9 items-center px-3 text-sm font-semibold text-muted-foreground hover:text-foreground sm:flex">Discard</Link>
        <Button size="sm" variant="secondary" onClick={() => save("Draft saved")}>Save draft</Button>
        <Button size="sm" onClick={() => { setStatus("Active"); save(isEdit ? "Changes published" : "Product published"); }}>{isEdit ? "Save changes" : "Publish"}</Button>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="grid gap-6">
          <Card title="Photos" description="The first photo is the cover shown in the shop.">
            <ImageUploader initial={product ? [product.image] : []} />
          </Card>

          <Card title="Basic information">
            <div className="grid gap-4">
              <Input label="Product name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Relaxed Linen Shirt" />
              <Textarea label="Description" defaultValue={isEdit ? "An easy shirt that works buttoned up for the office or open over a tee at the weekend." : ""} placeholder="Tell customers about the fit, feel and occasion." rows={4} />
              <Field label="Product details" hint="Short points on fabric, fit and care.">
                <div className="grid gap-2">
                  {details.map((d, i) => (
                    <div key={i} className="flex gap-2">
                      <input value={d} onChange={(e) => setDetails((l) => l.map((x, j) => (j === i ? e.target.value : x)))} placeholder="e.g. 100% combed cotton" className="h-10 flex-1 rounded-xs border border-border-strong px-3 text-sm focus:border-accent focus:outline-none" />
                      <Button variant="ghost" size="icon" className="size-10" aria-label="Remove detail" onClick={() => setDetails((l) => l.filter((_, j) => j !== i))}><X /></Button>
                    </div>
                  ))}
                  <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setDetails((l) => [...l, ""])}><Plus /> Add point</Button>
                </div>
              </Field>
            </div>
          </Card>

          <Card title="Pricing">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Selling price (Rs.)" type="number" min={0} value={price || ""} onChange={(e) => setPrice(Number(e.target.value))} placeholder="0" />
              <Input label="Original price (Rs.)" type="number" min={0} value={original || ""} onChange={(e) => setOriginal(Number(e.target.value))} placeholder="Optional, shown crossed out" hint={discount ? `Customers see ${discount}% off (${rs(original - price)} saved)` : undefined} />
              <Input label="SKU" defaultValue={product?.sku} placeholder="CS-XX-000" />
              <Input label="Brand" placeholder="Optional" />
            </div>
          </Card>

          <Card title="Colours, sizes & stock" description={variants.length ? `${variants.length} variants · ${totalStock} units in total` : "Add colours and sizes to create variants."}>
            <div className="grid gap-5">
              <Field label="Colours">
                <div className="flex flex-wrap items-center gap-2">
                  {colours.map((c) => (
                    <span key={c.name} className="inline-flex h-9 items-center gap-2 rounded-full border border-border-strong pr-1 pl-2.5 text-sm font-semibold">
                      <span className="size-4 rounded-full border border-border-strong" style={{ background: c.hex }} />
                      {c.name}
                      <button aria-label={`Remove ${c.name}`} onClick={() => setColours((l) => l.filter((x) => x.name !== c.name))} className="grid size-7 place-items-center rounded-full hover:bg-surface"><X className="size-3.5" /></button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input type="color" aria-label="Pick colour" value={draftColour.hex} onChange={(e) => setDraftColour((c) => ({ ...c, hex: e.target.value }))} className="h-10 w-12 cursor-pointer rounded-xs border border-border-strong bg-background p-1" />
                  <input value={draftColour.name} onChange={(e) => setDraftColour((c) => ({ ...c, name: e.target.value }))} onKeyDown={(e) => { if (e.key === "Enter" && draftColour.name.trim()) { setColours((l) => [...l, { ...draftColour, name: draftColour.name.trim() }]); setDraftColour((c) => ({ ...c, name: "" })); } }} placeholder="Colour name, e.g. Olive" className="h-10 flex-1 rounded-xs border border-border-strong px-3 text-sm focus:border-accent focus:outline-none" />
                  <Button variant="secondary" disabled={!draftColour.name.trim()} onClick={() => { setColours((l) => [...l, { ...draftColour, name: draftColour.name.trim() }]); setDraftColour((c) => ({ ...c, name: "" })); }}>Add</Button>
                </div>
              </Field>

              <Field label="Sizes">
                <div className="flex flex-wrap gap-2">
                  {[...new Set([...SIZE_PRESETS, ...sizes])].map((s) => (
                    <button key={s} type="button" aria-pressed={sizes.includes(s)} onClick={() => setSizes((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s]))} className={cn("h-9 min-w-11 rounded-xs border px-3 text-sm font-semibold transition-colors", sizes.includes(s) ? "border-foreground bg-foreground text-background" : "border-border-strong hover:border-foreground")}>{s}</button>
                  ))}
                  <input value={customSize} onChange={(e) => setCustomSize(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && customSize.trim()) { setSizes((l) => [...l, customSize.trim()]); setCustomSize(""); } }} placeholder="+ Custom (40, 4-5Y…)" className="h-9 w-40 rounded-xs border border-dashed border-border-strong px-3 text-sm focus:border-accent focus:outline-none" />
                </div>
              </Field>

              {variants.length > 0 && (
                <div className="overflow-x-auto rounded-sm border border-border">
                  <table className="w-full min-w-[26rem] text-left text-sm">
                    <thead className="bg-surface text-xs text-muted-foreground"><tr><th className="px-3 py-2 font-semibold">Variant</th><th className="px-3 py-2 font-semibold">Stock</th></tr></thead>
                    <tbody>
                      {variants.map((v) => (
                        <tr key={v.key} className="border-t border-border">
                          <td className="px-3 py-2"><span className="inline-flex items-center gap-2 font-semibold"><span className="size-3.5 rounded-full border border-border-strong" style={{ background: v.colour.hex }} />{v.colour.name} / {v.size}</span></td>
                          <td className="px-3 py-2"><input type="number" min={0} aria-label={`Stock for ${v.key}`} value={stock[v.key] ?? (isEdit ? 8 : 0)} onChange={(e) => setStock((s) => ({ ...s, [v.key]: Number(e.target.value) }))} className="tabular h-9 w-24 rounded-xs border border-border-strong px-2 text-sm focus:border-accent focus:outline-none" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </Card>

          <Card title="Search listing" description="How this product appears on Google.">
            <div className="grid gap-4">
              <Input label="Page title" placeholder={name || "Product name | Clothing Store"} />
              <Textarea label="Meta description" rows={2} placeholder="One or two sentences for search results." />
            </div>
          </Card>
        </div>

        <div className="grid gap-6 lg:sticky lg:top-40">
          <Card title="Status">
            <div className="grid gap-4">
              <Select label="Visibility" options={["Active", "Draft", "Coming soon", "Out of stock", "Archived"]} value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)} />
              <p className="text-xs text-muted-foreground">{status === "Active" ? "Visible to customers in the shop." : "Hidden from customers or shown with a label until set to Active."}</p>
            </div>
          </Card>

          <Card title="Organisation">
            <div className="grid gap-4">
              <Select label="Category" placeholder="Choose a category" options={categoryOptions} defaultValue={product?.category ?? ""} />
              <Field label="Collections">
                <div className="grid gap-2">
                  {collections.map((c) => (
                    <label key={c.id} className="flex cursor-pointer items-center gap-2.5 text-sm">
                      <input type="checkbox" checked={inCollections.includes(c.id)} onChange={() => setInCollections((l) => (l.includes(c.id) ? l.filter((x) => x !== c.id) : [...l, c.id]))} className="size-4 accent-[var(--accent)]" />
                      {c.name}
                    </label>
                  ))}
                </div>
              </Field>
              <Field label="Tags">
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((t) => (
                    <span key={t} className="inline-flex h-7 items-center gap-1 rounded-full bg-surface pr-1 pl-2.5 text-xs font-semibold">{t}<button aria-label={`Remove ${t}`} onClick={() => setTags((l) => l.filter((x) => x !== t))} className="grid size-5 place-items-center rounded-full hover:bg-surface-strong"><X className="size-3" /></button></span>
                  ))}
                </div>
                <input value={tagDraft} onChange={(e) => setTagDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && tagDraft.trim()) { setTags((l) => [...l, tagDraft.trim()]); setTagDraft(""); } }} placeholder="Type a tag and press Enter" className="h-10 rounded-xs border border-border-strong px-3 text-sm focus:border-accent focus:outline-none" />
              </Field>
            </div>
          </Card>

          <Card title="Labels & placement">
            <div className="grid gap-4">
              {FLAGS.map(([key, label, description]) => (
                <Toggle key={key} label={label} description={description} checked={flags[key]} onChange={(v) => setFlags((f) => ({ ...f, [key]: v }))} />
              ))}
            </div>
          </Card>

          <Card title="Colour video" description="Optional Instagram or Facebook link showing every colour.">
            <Input label="Video URL" placeholder="https://instagram.com/reel/…" />
          </Card>

          {isEdit && (
            <Button variant="secondary" className="text-danger" onClick={() => toast("Delete confirmation opens here")}><Trash2 /> Delete product</Button>
          )}
        </div>
      </div>
    </>
  );
}
