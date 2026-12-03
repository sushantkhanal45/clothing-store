"use client";

import {
  PRODUCT_AVAILABILITIES,
  PRODUCT_STATUS_LABELS,
  SPEC_COLUMNS,
  productInputSchema,
  slugify,
  type AdminProduct,
  type MerchandisingFlags,
  type ProductAvailability,
  type ProductColour,
  type ProductImage,
  type ProductInput,
  type ProductSpec,
} from "@clothing-store/shared";
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, ImagePlus, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input, inputClasses } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, Field, StatusPill, Toggle, rs, useToast } from "@/components/admin/ui";
import { ADMIN_ROUTES, ROUTES } from "@/constants/routes";
import { ProductMedia } from "@/features/catalog/components/product-media";
import { cn } from "@/lib/cn";
import type { ProductFormOptions } from "../lib/product-form-options";
import { productStatusLabel, productStatusTone, stockTone } from "../lib/product-display";
import { refreshShop } from "../lib/refresh-shop";
import { AdminApiError, type FieldIssue } from "../services/admin-api";
import { getProduct, saveProduct } from "../services/admin-products";

const SIZE_PRESETS = ["XS", "S", "M", "L", "XL", "XXL"];
const FLAGS: [keyof MerchandisingFlags, string, string][] = [
  ["newArrival", "New arrival", "Shows the “New” label and appears in New Arrivals"],
  ["bestSeller", "Best seller", "Appears in Best Sellers"],
  ["trending", "Trending", "Appears in Trending Now"],
  ["featured", "Featured", "Shown on the homepage"],
  ["onSale", "On sale", "Appears in the Sale collection"],
];
const NO_FLAGS: MerchandisingFlags = { newArrival: true, bestSeller: false, trending: false, featured: false, onSale: false };

/** Everything the form edits. Numbers are kept as typed text until saving. */
type Draft = {
  name: string;
  sku: string;
  brand: string;
  categorySlug: string;
  sellingPrice: string;
  originalPrice: string;
  images: ProductImage[];
  colours: ProductColour[];
  sizes: string[];
  /** Stock per colour/size (see variantKey) as typed. Missing means "unchanged" (or 0 for a new one). */
  stock: Record<string, string>;
  availability: ProductAvailability;
  flags: MerchandisingFlags;
  tags: string[];
  colourVideoUrl: string;
  description: string;
  specs: ProductSpec[];
  details: string[];
  seoTitle: string;
  seoDescription: string;
};
type Errors = Partial<Record<string, string>>;

/** The error(s) that go away when a field is edited (keys are the API's field names). */
const CLEARS: Partial<Record<keyof Draft, string[]>> = {
  name: ["name"],
  sku: ["sku"],
  brand: ["brand"],
  categorySlug: ["category"],
  sellingPrice: ["sellingPrice", "originalPrice"],
  originalPrice: ["originalPrice"],
  images: ["images"],
  colours: ["colours", "variants"],
  sizes: ["sizes", "variants"],
  stock: ["variants"],
  tags: ["tags"],
  colourVideoUrl: ["colourVideoUrl"],
  description: ["description"],
  specs: ["specs"],
  details: ["details"],
  seoTitle: ["seo"],
  seoDescription: ["seo"],
};
/** Fields that show their own error next to them; anything else is listed in the banner. */
const SHOWN_ERRORS = new Set(Object.values(CLEARS).flat());

const variantKey = (colour: string, size: string) => `${colour.toLowerCase()}|${size}`;
const toNumber = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));

function draftFrom(product?: AdminProduct): Draft {
  return {
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    brand: product?.brand ?? "",
    categorySlug: product?.categorySlug ?? "",
    sellingPrice: product ? String(product.sellingPrice) : "",
    originalPrice: product?.originalPrice ? String(product.originalPrice) : "",
    images: product?.images ?? [],
    colours: product?.colours ?? [],
    sizes: product?.sizes ?? [],
    stock: {},
    availability: product?.availability ?? "DRAFT",
    flags: product?.flags ?? NO_FLAGS,
    tags: product?.tags ?? [],
    colourVideoUrl: product?.colourVideoUrl ?? "",
    description: product?.description ?? "",
    specs: product?.specs ?? [],
    details: product?.details.length ? product.details : [""],
    seoTitle: product?.seo?.title ?? "",
    seoDescription: product?.seo?.description ?? "",
  };
}

/** First problem per field (`path[0]`), as the form shows them. */
function errorsFrom(issues: FieldIssue[]): Errors {
  const errors: Errors = {};
  for (const issue of issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= issue.message;
  }
  return errors;
}

function FieldError({ children }: { children?: string }) {
  return children ? <p className="text-xs font-medium text-danger">{children}</p> : null;
}

/**
 * Edit form for an existing product: loads it (GET /admin/products/:id), then shows the form.
 * After a save the form starts again from what the server saved, so the next save
 * compares stock against the new numbers.
 */
export function ProductEditor({ id, options }: { id: string; options: ProductFormOptions }) {
  const [state, setState] = useState<{ status: "loading" } | { status: "ready"; product: AdminProduct } | { status: "error"; message: string; missing: boolean }>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    getProduct(id, controller.signal)
      .then((product) => setState({ status: "ready", product }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const missing = error instanceof AdminApiError && (error.status === 404 || error.status === 400);
        setState({ status: "error", missing, message: missing ? "This product doesn't exist." : error instanceof AdminApiError ? error.message : "Couldn't load this product." });
      });
    return () => controller.abort();
  }, [id]);

  if (state.status === "loading") return <div aria-busy="true" className="h-96 animate-pulse rounded-md bg-surface" />;
  if (state.status === "error")
    return (
      <div className="grid place-items-center gap-3 px-6 py-20 text-center">
        <p className="text-sm font-semibold">{state.message}</p>
        <Link href={ADMIN_ROUTES.products} className={buttonClasses({ variant: "secondary", size: "sm" })}>
          Back to products
        </Link>
      </div>
    );
  return <ProductForm key={state.product.updatedAt} product={state.product} options={options} onSaved={(product) => setState({ status: "ready", product })} />;
}

/** Add a product (no `product`) or edit one. Checks the form with the same rules as the server before sending. */
export function ProductForm({ product, options, onSaved }: { product?: AdminProduct; options: ProductFormOptions; onSaved?: (product: AdminProduct) => void }) {
  const toast = useToast();
  const router = useRouter();
  const isEdit = Boolean(product);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(product));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [draftColour, setDraftColour] = useState<ProductColour>({ name: "", hex: "#6d3ccb" });
  const [customSize, setCustomSize] = useState("");
  const [tagDraft, setTagDraft] = useState("");

  /** Changes one field and clears its error, so a fixed field stops showing as wrong. */
  const set = <K extends keyof Draft>(key: K, value: Draft[K] | ((current: Draft[K]) => Draft[K])) => {
    setDraft((d) => ({ ...d, [key]: typeof value === "function" ? (value as (current: Draft[K]) => Draft[K])(d[key]) : value }));
    const cleared: string[] = CLEARS[key] ?? [];
    setErrors((e) => (cleared.some((field) => e[field]) ? Object.fromEntries(Object.entries(e).filter(([field]) => !cleared.includes(field))) : e));
  };

  // Size/colour pairs the product already has: their ids keep carts working, their stock is what the form started from.
  const existing = new Map((product?.variants ?? []).map((v) => [variantKey(v.colour, v.size), v]));
  const stockText = (colour: string, size: string) => draft.stock[variantKey(colour, size)] ?? String(existing.get(variantKey(colour, size))?.stock ?? 0);
  const variants = draft.colours.flatMap((colour) => draft.sizes.map((size) => ({ colour, size, key: variantKey(colour.name, size) })));
  const totalStock = variants.reduce((sum, v) => sum + (Number(stockText(v.colour.name, v.size)) || 0), 0);

  const selling = toNumber(draft.sellingPrice);
  const original = toNumber(draft.originalPrice);
  const discount = original > selling && selling > 0 ? Math.round((1 - selling / original) * 100) : 0;

  // A product whose category isn't in the shop any more shows it, so the admin sees what to change.
  const categories = [...options.categories];
  if (product && !categories.some((c) => c.slug === product.categorySlug)) {
    categories.push({ slug: product.categorySlug, name: product.categoryName, department: "No longer in the shop" });
  }
  const departments = [...new Set(categories.map((c) => c.department))];
  const collectionTagNames = new Set(options.collectionTags.map((c) => c.tag));

  function toInput(availability: ProductAvailability): ProductInput {
    const category = categories.find((c) => c.slug === draft.categorySlug);
    return {
      name: draft.name,
      sku: draft.sku,
      brand: draft.brand,
      category: { slug: category?.slug ?? "", name: category?.name ?? "" },
      sellingPrice: selling,
      originalPrice: draft.originalPrice.trim() ? original : undefined,
      images: draft.images,
      colours: draft.colours,
      sizes: draft.sizes,
      variants: variants.map(({ colour, size, key }) => {
        const was = existing.get(key);
        return { id: was?.id, size, colour: colour.name, stock: toNumber(stockText(colour.name, size)), stockWas: was?.stock };
      }),
      availability,
      flags: draft.flags,
      tags: draft.tags,
      colourVideoUrl: draft.colourVideoUrl,
      description: draft.description,
      // Half-filled lines are sent, so the check can point at them.
      specs: draft.specs.filter((s) => s.label.trim() || s.value.trim()),
      details: draft.details.filter((d) => d.trim()),
      seo: { title: draft.seoTitle, description: draft.seoDescription },
    };
  }

  // Field problems give a summary at the top; other problems (network, server) give their own message.
  const errorCount = Object.keys(errors).length;
  const otherErrors = Object.entries(errors).flatMap(([field, message]) => (SHOWN_ERRORS.has(field) || !message ? [] : [message]));
  const banner = formError ?? (errorCount ? ["Please fix the highlighted fields.", ...otherErrors].join(" ") : null);

  function showErrors(next: Errors) {
    setErrors(next);
    setFormError(null);
    // Bring the first problem into view.
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-field-error]")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  async function save(availability: ProductAvailability) {
    const input = toInput(availability);
    const checked = productInputSchema.safeParse(input);
    if (!checked.success) return showErrors(errorsFrom(checked.error.issues as FieldIssue[]));

    setSaving(true);
    setErrors({});
    setFormError(null);
    try {
      const saved = await saveProduct(input, product?.id);
      await refreshShop();
      if (product) {
        toast("Changes saved");
        onSaved?.(saved);
      } else {
        toast(availability === "DRAFT" ? "Draft saved" : "Product added to the shop");
        router.replace(ADMIN_ROUTES.product(saved.id));
      }
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 400 && error.details.length) showErrors(errorsFrom(error.details));
      else if (error instanceof AdminApiError && error.status === 409) showErrors({ sku: error.message });
      else setFormError(error instanceof AdminApiError ? error.message : "Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function addColour() {
    const name = draftColour.name.trim();
    if (!name || draft.colours.some((c) => c.name.toLowerCase() === name.toLowerCase())) return;
    set("colours", (l) => [...l, { name, hex: draftColour.hex }]);
    setDraftColour((c) => ({ ...c, name: "" }));
  }
  function toggleSize(size: string) {
    set("sizes", (l) => {
      if (l.includes(size)) return l.filter((s) => s !== size);
      const next = [...l, size];
      // Keep the usual sizes in order (S before M); custom sizes stay where they were added.
      const rank = (s: string) => (SIZE_PRESETS.includes(s) ? SIZE_PRESETS.indexOf(s) : 100 + next.indexOf(s));
      return next.sort((a, b) => rank(a) - rank(b));
    });
  }
  function addTag(tag: string) {
    const value = tag.trim().toLowerCase();
    if (value && !draft.tags.includes(value)) set("tags", (l) => [...l, value]);
  }
  const colourTaken = draft.colours.some((c) => c.name.toLowerCase() === draftColour.name.trim().toLowerCase());

  return (
    <>
      {/* Sticky action bar */}
      <div className="sticky top-16 z-10 -mx-4 mb-6 flex flex-wrap items-center gap-3 border-b border-border bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <Link href={ADMIN_ROUTES.products} aria-label="Back to products" className="grid size-9 place-items-center rounded-sm border border-border-strong bg-background hover:bg-surface-strong">
          <ArrowLeft className="size-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold">{draft.name || "New product"}</h1>
          {product && <StatusPill tone={productStatusTone(product.availability)}>{productStatusLabel(product.availability)}</StatusPill>}
        </div>
        <Link href={ADMIN_ROUTES.products} className="hidden h-9 items-center px-3 text-sm font-semibold text-muted-foreground hover:text-foreground sm:flex">
          Discard
        </Link>
        {isEdit ? (
          <Button size="sm" disabled={saving} onClick={() => save(draft.availability)}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        ) : (
          <>
            <Button size="sm" variant="secondary" disabled={saving} onClick={() => save("DRAFT")}>
              Save as draft
            </Button>
            <Button size="sm" disabled={saving} onClick={() => save("ACTIVE")}>
              {saving ? "Saving…" : "Publish"}
            </Button>
          </>
        )}
      </div>

      {banner && (
        <p role="alert" className="mb-6 rounded-sm border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger">
          {banner}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="grid gap-6">
          <Card title="Photos" description="The first photo is the cover shown in the shop.">
            <Photos images={draft.images} colours={draft.colours} productName={draft.name} onChange={(images) => set("images", images)} />
            <ErrorMark message={errors.images} />
          </Card>

          <Card title="Basic information">
            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <Input label="Product name" value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Relaxed Linen Shirt" error={errors.name} data-field-error={errors.name ? "" : undefined} />
                <p className="text-xs text-muted-foreground">
                  {product ? (
                    <>
                      Address in the shop: <span className="font-semibold">{ROUTES.product(product.slug)}</span> (stays the same if you rename it)
                    </>
                  ) : draft.name.trim() ? (
                    <>
                      Address in the shop: <span className="font-semibold">{ROUTES.product(slugify(draft.name) || "…")}</span>
                    </>
                  ) : null}
                </p>
              </div>
              <Textarea label="Description" value={draft.description} onChange={(e) => set("description", e.target.value)} placeholder="Tell customers about the fit, feel and occasion." rows={4} error={errors.description} />
              <Field label="Product details" hint="Short extra points, like “Chest pocket”. Fabric, fit and care go in Specifications.">
                <div className="grid gap-2">
                  {draft.details.map((d, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        value={d}
                        aria-label={`Detail ${i + 1}`}
                        onChange={(e) => set("details", (l) => l.map((x, j) => (j === i ? e.target.value : x)))}
                        placeholder="e.g. 100% combed cotton"
                        className="h-10 min-w-0 flex-1 rounded-xs border border-border-strong px-3 text-sm focus:border-accent focus:outline-none"
                      />
                      <Button variant="ghost" size="icon" className="size-10" aria-label="Remove detail" onClick={() => set("details", (l) => l.filter((_, j) => j !== i))}>
                        <X />
                      </Button>
                    </div>
                  ))}
                  <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => set("details", (l) => [...l, ""])}>
                    <Plus /> Add point
                  </Button>
                </div>
              </Field>
              <ErrorMark message={errors.details} />
            </div>
          </Card>

          <Card title="Specifications" description="Shown as a table on the product page. Leave out what doesn't apply.">
            <div className="grid gap-2">
              {draft.specs.map((spec, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] gap-2">
                  <input
                    value={spec.label}
                    list="spec-labels"
                    aria-label={`Specification ${i + 1} name`}
                    onChange={(e) => set("specs", (l) => l.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                    placeholder="e.g. Material"
                    className="h-10 min-w-0 rounded-xs border border-border-strong px-3 text-sm font-semibold focus:border-accent focus:outline-none"
                  />
                  <input
                    value={spec.value}
                    aria-label={`Specification ${i + 1} value`}
                    onChange={(e) => set("specs", (l) => l.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                    placeholder="e.g. 100% cotton"
                    className="h-10 min-w-0 rounded-xs border border-border-strong px-3 text-sm focus:border-accent focus:outline-none"
                  />
                  <Button variant="ghost" size="icon" className="size-10" aria-label="Remove specification" onClick={() => set("specs", (l) => l.filter((_, j) => j !== i))}>
                    <X />
                  </Button>
                </div>
              ))}
              {/* Suggests the usual names (the import template's columns) that aren't used yet. */}
              <datalist id="spec-labels">
                {SPEC_COLUMNS.filter((label) => !draft.specs.some((s) => s.label.trim().toLowerCase() === label.toLowerCase())).map((label) => (
                  <option key={label} value={label} />
                ))}
              </datalist>
              <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => set("specs", (l) => [...l, { label: "", value: "" }])}>
                <Plus /> Add specification
              </Button>
              <ErrorMark message={errors.specs} />
            </div>
          </Card>

          <Card title="Pricing">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Input
                label="Selling price (Rs.)"
                type="number"
                inputMode="numeric"
                min={0}
                value={draft.sellingPrice}
                onChange={(e) => set("sellingPrice", e.target.value)}
                placeholder="0"
                error={errors.sellingPrice}
                data-field-error={errors.sellingPrice ? "" : undefined}
              />
              <Input
                label="Original price (Rs.)"
                type="number"
                inputMode="numeric"
                min={0}
                value={draft.originalPrice}
                onChange={(e) => set("originalPrice", e.target.value)}
                placeholder="Optional, shown crossed out"
                error={errors.originalPrice}
                data-field-error={errors.originalPrice ? "" : undefined}
                hint={discount ? `Customers see ${discount}% off (${rs(original - selling)} saved). Turn on “On sale” to list it in the Sale collection.` : undefined}
              />
              <Input
                label="SKU (your stock code)"
                value={draft.sku}
                onChange={(e) => set("sku", e.target.value)}
                placeholder={isEdit ? "" : "Leave empty to create one"}
                error={errors.sku}
                data-field-error={errors.sku ? "" : undefined}
              />
              <Input label="Brand" value={draft.brand} onChange={(e) => set("brand", e.target.value)} placeholder="Optional" error={errors.brand} />
            </div>
          </Card>

          <Card
            title="Colours, sizes & stock"
            description={variants.length ? `${variants.length} colour/size options · ${totalStock.toLocaleString("en-IN")} units in total` : "Add colours and sizes, then enter the stock for each."}
          >
            <div className="grid gap-5">
              <Field label="Colours">
                {draft.colours.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {draft.colours.map((c) => (
                      <span key={c.name} className="inline-flex h-9 items-center gap-2 rounded-full border border-border-strong pr-1 pl-2.5 text-sm font-semibold">
                        <span className="size-4 rounded-full border border-border-strong" style={{ background: c.hex }} />
                        {c.name}
                        <button
                          type="button"
                          aria-label={`Remove ${c.name}`}
                          onClick={() => {
                            set("colours", (l) => l.filter((x) => x.name !== c.name));
                            // Its photos stay, now for every colour.
                            if (draft.images.some((image) => image.colour === c.name)) set("images", (l) => l.map((image) => (image.colour === c.name ? { ...image, colour: undefined } : image)));
                          }}
                          className="grid size-7 place-items-center rounded-full hover:bg-surface"
                        >
                          <X className="size-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input type="color" aria-label="Pick colour" value={draftColour.hex} onChange={(e) => setDraftColour((c) => ({ ...c, hex: e.target.value }))} className="h-10 w-12 shrink-0 cursor-pointer rounded-xs border border-border-strong bg-background p-1" />
                  <input
                    value={draftColour.name}
                    aria-label="Colour name"
                    onChange={(e) => setDraftColour((c) => ({ ...c, name: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addColour();
                      }
                    }}
                    placeholder="Colour name, e.g. Olive"
                    className="h-10 min-w-0 flex-1 rounded-xs border border-border-strong px-3 text-sm focus:border-accent focus:outline-none"
                  />
                  <Button variant="secondary" disabled={!draftColour.name.trim() || colourTaken} onClick={addColour}>
                    Add
                  </Button>
                </div>
                {colourTaken && <p className="text-xs text-muted-foreground">That colour is already added.</p>}
                <ErrorMark message={errors.colours} />
              </Field>

              <Field label="Sizes">
                <div className="flex flex-wrap gap-2">
                  {[...new Set([...SIZE_PRESETS, ...draft.sizes])].map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={draft.sizes.includes(s)}
                      onClick={() => toggleSize(s)}
                      className={cn("h-9 min-w-11 rounded-xs border px-3 text-sm font-semibold transition-colors", draft.sizes.includes(s) ? "border-foreground bg-foreground text-background" : "border-border-strong hover:border-foreground")}
                    >
                      {s}
                    </button>
                  ))}
                  <input
                    value={customSize}
                    aria-label="Custom size"
                    onChange={(e) => setCustomSize(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && customSize.trim()) {
                        e.preventDefault();
                        if (!draft.sizes.includes(customSize.trim())) toggleSize(customSize.trim());
                        setCustomSize("");
                      }
                    }}
                    placeholder="+ Other size (40, 4-5Y…), Enter"
                    className="h-9 w-52 rounded-xs border border-dashed border-border-strong px-3 text-sm focus:border-accent focus:outline-none"
                  />
                </div>
                <ErrorMark message={errors.sizes} />
              </Field>

              {variants.length > 0 && (
                <div className="overflow-x-auto rounded-sm border border-border">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-surface text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Colour / size</th>
                        <th className="px-3 py-2 text-right font-semibold">Stock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {variants.map(({ colour, size, key }) => {
                        const value = stockText(colour.name, size);
                        const valid = /^\d+$/.test(value);
                        return (
                          <tr key={key} className="border-t border-border">
                            <td className="px-3 py-2">
                              <span className="inline-flex items-center gap-2 font-semibold">
                                <span className="size-3.5 rounded-full border border-border-strong" style={{ background: colour.hex }} />
                                {colour.name} / {size}
                                {product && !existing.has(key) && <span className="text-2xs font-bold text-accent uppercase">New</span>}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                aria-label={`Stock for ${colour.name} ${size}`}
                                value={value}
                                onChange={(e) => set("stock", (s) => ({ ...s, [key]: e.target.value }))}
                                className={cn("tabular h-9 w-24 rounded-xs border border-border-strong px-2 text-right text-sm focus:border-accent focus:outline-none", valid ? stockTone(Number(value)) : "border-danger")}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {/* With no colours or sizes, their own messages already explain it. */}
              <ErrorMark message={errors.colours || errors.sizes ? undefined : errors.variants} />
              {isEdit && <p className="text-xs text-muted-foreground">Removing a colour or size removes its stock when you save. If something sells while you edit, it&apos;s taken off your new number too.</p>}
            </div>
          </Card>

          <Card title="Search listing" description="How this product appears on Google. Leave empty to use the name and description.">
            <div className="grid gap-4">
              <Input label="Page title" value={draft.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} placeholder={draft.name || "Product name"} maxLength={70} error={errors.seo} />
              <Textarea label="Meta description" rows={2} value={draft.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} placeholder="One or two sentences for search results." maxLength={170} />
            </div>
          </Card>
        </div>

        <div className="grid gap-6 lg:sticky lg:top-40">
          {isEdit ? (
            <Card title="Status">
              <div className="grid gap-2">
                <label htmlFor="product-status" className="text-xs font-semibold">
                  Visibility
                </label>
                <select id="product-status" value={draft.availability} onChange={(e) => set("availability", e.target.value as ProductAvailability)} className={cn(inputClasses, "cursor-pointer")}>
                  {PRODUCT_AVAILABILITIES.map((s) => (
                    <option key={s} value={s}>
                      {PRODUCT_STATUS_LABELS[s].label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">{PRODUCT_STATUS_LABELS[draft.availability].help}</p>
                {product && ["ACTIVE", "COMING_SOON", "OUT_OF_STOCK"].includes(product.availability) && (
                  <a href={ROUTES.product(product.slug)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4">
                    View in shop <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
            </Card>
          ) : (
            <Card title="Status">
              <p className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Publish</span> puts it in the shop now. <span className="font-semibold text-foreground">Save as draft</span> keeps it hidden until you&apos;re ready.
              </p>
            </Card>
          )}

          <Card title="Organisation">
            <div className="grid gap-4">
              <div className="grid gap-1.5" data-field-error={errors.category ? "" : undefined}>
                <label htmlFor="product-category" className="text-xs font-semibold">
                  Category
                </label>
                <select
                  id="product-category"
                  value={draft.categorySlug}
                  onChange={(e) => set("categorySlug", e.target.value)}
                  aria-invalid={errors.category ? true : undefined}
                  className={cn(inputClasses, "cursor-pointer", errors.category && "border-danger")}
                >
                  <option value="" disabled>
                    Choose a category
                  </option>
                  {departments.map((department) => (
                    <optgroup key={department} label={department}>
                      {categories
                        .filter((c) => c.department === department)
                        .map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name}
                            {c.visible === false ? " (hidden in the shop)" : ""}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
                <FieldError>{errors.category}</FieldError>
              </div>

              {options.collectionTags.length > 0 && (
                <Field label="Also show in" hint="Collections that pick products by tag.">
                  <div className="grid gap-2">
                    {options.collectionTags.map((c) => (
                      <label key={c.tag} className="flex cursor-pointer items-center gap-2.5 text-sm">
                        <input
                          type="checkbox"
                          checked={draft.tags.includes(c.tag)}
                          onChange={() => set("tags", (l) => (l.includes(c.tag) ? l.filter((t) => t !== c.tag) : [...l, c.tag]))}
                          className="size-4 accent-[var(--accent)]"
                        />
                        {c.title}
                      </label>
                    ))}
                  </div>
                </Field>
              )}

              <Field label="Tags" hint="Words that help customers find it in search.">
                {draft.tags.some((t) => !collectionTagNames.has(t)) && (
                  <div className="flex flex-wrap gap-1.5">
                    {draft.tags
                      .filter((t) => !collectionTagNames.has(t))
                      .map((t) => (
                        <span key={t} className="inline-flex h-7 items-center gap-1 rounded-full bg-surface pr-1 pl-2.5 text-xs font-semibold">
                          {t}
                          <button type="button" aria-label={`Remove ${t}`} onClick={() => set("tags", (l) => l.filter((x) => x !== t))} className="grid size-5 place-items-center rounded-full hover:bg-surface-strong">
                            <X className="size-3" />
                          </button>
                        </span>
                      ))}
                  </div>
                )}
                <input
                  value={tagDraft}
                  aria-label="Add a tag"
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === ",") && tagDraft.trim()) {
                      e.preventDefault();
                      addTag(tagDraft);
                      setTagDraft("");
                    }
                  }}
                  onBlur={() => {
                    addTag(tagDraft);
                    setTagDraft("");
                  }}
                  placeholder="Type a tag and press Enter"
                  className="h-10 rounded-xs border border-border-strong px-3 text-sm focus:border-accent focus:outline-none"
                />
                <FieldError>{errors.tags}</FieldError>
              </Field>
            </div>
          </Card>

          <Card title="Labels & placement">
            <div className="grid gap-4">
              {FLAGS.map(([key, label, description]) => (
                <Toggle key={key} label={label} description={description} checked={draft.flags[key]} onChange={(v) => set("flags", (f) => ({ ...f, [key]: v }))} />
              ))}
            </div>
          </Card>

          <Card title="Colour video" description="Optional Instagram or Facebook link showing every colour.">
            <Input label="Video link" type="url" value={draft.colourVideoUrl} onChange={(e) => set("colourVideoUrl", e.target.value)} placeholder="https://instagram.com/reel/…" error={errors.colourVideoUrl} data-field-error={errors.colourVideoUrl ? "" : undefined} />
          </Card>

          {isEdit && <p className="px-1 text-xs text-muted-foreground">To take a product out of the shop, set its status to Archived. Past orders keep their details.</p>}
        </div>
      </div>
    </>
  );
}

/** An error under a section, marked so a failed save can scroll to it. */
function ErrorMark({ message }: { message?: string }) {
  return message ? (
    <p data-field-error="" className="mt-2 text-xs font-medium text-danger">
      {message}
    </p>
  ) : null;
}

/**
 * Photos: reorder, make cover, choose the colour each one shows, remove, or add one by its link.
 * Uploading photos needs image hosting (still to come).
 */
function Photos({ images, colours, productName, onChange }: { images: ProductImage[]; colours: ProductColour[]; productName: string; onChange: (images: ProductImage[]) => void }): ReactNode {
  const [link, setLink] = useState("");
  const move = (from: number, to: number) => {
    const next = [...images];
    next.splice(to, 0, next.splice(from, 1)[0]);
    onChange(next);
  };
  const linkValid = /^https:\/\/[^/\s]+\.[^/\s]+\S*$/i.test(link.trim());
  const full = images.length >= 12;
  function addLink() {
    if (!linkValid || full) return;
    onChange([...images, { url: link.trim(), alt: productName.trim() || "Product photo" }]);
    setLink("");
  }
  return (
    <div className="grid gap-3">
      {images.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {images.map((image, index) => (
            <li key={`${image.url ?? image.art?.kind}-${index}`} className="grid gap-1.5">
              <div className="relative aspect-[3/4] overflow-hidden rounded-sm border border-border bg-surface">
                <ProductMedia image={image} sizes="160px" />
                {index === 0 && <span className="absolute top-1.5 left-1.5 rounded-xs bg-foreground px-1.5 py-0.5 text-[0.625rem] font-bold tracking-wider text-background uppercase">Cover</span>}
                <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-foreground/70 to-transparent p-1.5">
                  <span className="flex gap-1">
                    <button type="button" aria-label="Move earlier" disabled={index === 0} onClick={() => move(index, index - 1)} className="grid size-6 place-items-center rounded-xs bg-background/90 disabled:opacity-40">
                      <ChevronLeft className="size-3.5" />
                    </button>
                    <button type="button" aria-label="Move later" disabled={index === images.length - 1} onClick={() => move(index, index + 1)} className="grid size-6 place-items-center rounded-xs bg-background/90 disabled:opacity-40">
                      <ChevronRight className="size-3.5" />
                    </button>
                  </span>
                  <button type="button" aria-label="Remove photo" onClick={() => onChange(images.filter((_, i) => i !== index))} className="grid size-6 place-items-center rounded-xs bg-background/90 text-danger">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
              {/* Which colour it shows: the product page shows a colour's own photos when it's picked. */}
              {colours.length > 1 && (
                <select
                  aria-label={`Colour in photo ${index + 1}`}
                  value={colours.some((c) => c.name === image.colour) ? image.colour : ""}
                  onChange={(e) => onChange(images.map((x, i) => (i === index ? { ...x, colour: e.target.value || undefined } : x)))}
                  className="h-8 w-full min-w-0 cursor-pointer rounded-xs border border-border-strong bg-background px-1.5 text-xs focus:border-accent focus:outline-none"
                >
                  <option value="">All colours</option>
                  {colours.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          type="url"
          value={link}
          aria-label="Photo link"
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addLink();
            }
          }}
          placeholder="Paste a photo link: https://…"
          disabled={full}
          className="h-10 min-w-0 flex-1 rounded-xs border border-border-strong px-3 text-sm focus:border-accent focus:outline-none disabled:bg-surface"
        />
        <Button variant="secondary" disabled={!linkValid || full} onClick={addLink}>
          Add photo
        </Button>
      </div>
      {link.trim() && !linkValid && <p className="text-xs text-muted-foreground">Use a full link starting with https://</p>}
      {full && <p className="text-xs text-muted-foreground">That&apos;s the most photos a product can have (12).</p>}
      <div className="flex items-start gap-3 rounded-md border-2 border-dashed border-border-strong bg-surface/50 px-4 py-4">
        <ImagePlus className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <div className="text-xs text-muted-foreground">
          <p className="text-sm font-semibold text-foreground">Photo upload is coming</p>
          <p>Until then, add photos by their link (only photos you have the right to use). Without photos the shop shows a plain placeholder.</p>
        </div>
      </div>
    </div>
  );
}
