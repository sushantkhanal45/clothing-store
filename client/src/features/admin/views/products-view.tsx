"use client";

import {
  LOW_STOCK_AT,
  PRODUCT_AVAILABILITIES,
  type AdminProduct,
  type AdminProductList,
  type AdminProductSummary,
  type ImportCategory,
  type ProductAvailability,
} from "@clothing-store/shared";
import { AlertTriangle, ChevronLeft, ChevronRight, Download, Pencil, Plus, RotateCw, Search, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, Drawer, EmptyState, PageHeader, StatusPill, Tabs, rs, useToast } from "@/components/admin/ui";
import { ADMIN_ROUTES } from "@/constants/routes";
import { ProductMedia } from "@/features/catalog/components/product-media";
import { cn } from "@/lib/cn";
import { DemoProductsNotice } from "../components/demo-products-card";
import { ImportProductsDialog } from "../components/import-products-dialog";
import { productStatusLabel, productStatusTone, stockSummary, stockTone } from "../lib/product-display";
import { refreshShop } from "../lib/refresh-shop";
import { AdminApiError } from "../services/admin-api";
import { exportProducts, getProduct, listProducts, updateStock } from "../services/admin-products";

type Tab = "ALL" | ProductAvailability;
/** `key` says which tab, search and page the result is for, so older results can be dimmed while the next loads. */
type Load = { status: "loading" } | { status: "ready"; key: string; data: AdminProductList } | { status: "error"; message: string };

const isStatus = (value: string | null): value is ProductAvailability => PRODUCT_AVAILABILITIES.includes(value as ProductAvailability);

function Thumb({ product }: { product: AdminProductSummary }) {
  return (
    <span className="relative aspect-[3/4] w-11 shrink-0 overflow-hidden rounded-xs bg-surface">
      {product.image && <ProductMedia image={product.image} sizes="44px" />}
    </span>
  );
}

/** Stock line with sold-out sizes in red and nearly-gone ones in amber. */
function StockSummary({ product: { totalStock, soldOut, lowStock } }: { product: AdminProductSummary }) {
  return (
    <>
      <span className={cn(totalStock === 0 && "font-semibold text-danger")}>{totalStock.toLocaleString("en-IN")} in stock</span>
      {soldOut > 0 && <span className="text-danger"> · {soldOut} sold out</span>}
      {lowStock > 0 && <span className="text-sale"> · {lowStock} low</span>}
    </>
  );
}

function DemoBadge() {
  return (
    <span title="Sample product that came with the shop" className="rounded-xs bg-surface px-1.5 py-0.5 text-2xs font-bold tracking-wide text-muted-foreground uppercase">
      Demo
    </span>
  );
}

/**
 * Products list (GET /admin/products). The tab, search, Running low filter and page live in the
 * URL, like the orders list. "Stock" opens a drawer to change stock without opening the whole form.
 * Import adds products in bulk from a CSV (the shop's `categories` are the codes it accepts);
 * Export downloads the products the list shows, in the same columns.
 */
export function ProductsView({ categories }: { categories: ImportCategory[] }) {
  const router = useRouter();
  const toast = useToast();
  const params = useSearchParams();
  const rawStatus = params.get("status");
  const tab: Tab = isStatus(rawStatus) ? rawStatus : "ALL";
  const q = params.get("q") ?? "";
  const lowOnly = params.get("stock") === "low";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [search, setSearch] = useState(q);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [reloads, setReloads] = useState(0);
  const [stockFor, setStockFor] = useState<AdminProductSummary | null>(null);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);

  async function download() {
    setExporting(true);
    try {
      await exportProducts({ status: tab === "ALL" ? undefined : tab, q: q || undefined, stock: lowOnly ? "low" : undefined });
    } catch (error) {
      toast(error instanceof AdminApiError ? error.message : "Couldn't export. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  function go(next: { tab?: Tab; q?: string; low?: boolean; page?: number }) {
    const url = new URLSearchParams();
    const nextTab = next.tab ?? tab;
    const nextQ = next.q ?? q;
    const nextPage = next.page ?? 1;
    if (nextTab !== "ALL") url.set("status", nextTab);
    if (nextQ) url.set("q", nextQ);
    if (next.low ?? lowOnly) url.set("stock", "low");
    if (nextPage > 1) url.set("page", String(nextPage));
    router.replace(url.size ? `${ADMIN_ROUTES.products}?${url}` : ADMIN_ROUTES.products, { scroll: false });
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
    const key = `${tab}|${q}|${lowOnly}|${page}|${reloads}`;
    listProducts({ status: tab === "ALL" ? undefined : tab, q: q || undefined, stock: lowOnly ? "low" : undefined, page }, controller.signal)
      .then((data) => setLoad({ status: "ready", key, data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoad({ status: "error", message: error instanceof AdminApiError ? error.message : "Couldn't load products." });
      });
    return () => controller.abort();
  }, [tab, q, lowOnly, page, reloads]);

  const data = load.status === "ready" ? load.data : null;
  const stale = load.status === "ready" && load.key !== `${tab}|${q}|${lowOnly}|${page}|${reloads}`;
  const counts = data?.counts;
  const tabs = [
    { id: "ALL" as const, label: "All", count: counts?.ALL },
    ...PRODUCT_AVAILABILITIES.map((s) => ({ id: s, label: productStatusLabel(s), count: counts?.[s] })),
  ];
  const lastPage = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        title="Products"
        description="Add products, change prices and keep stock up to date."
        actions={
          <>
            <Button variant="secondary" onClick={() => setReloads((n) => n + 1)}>
              <RotateCw /> Refresh
            </Button>
            <Button variant="secondary" onClick={() => setImporting(true)}>
              <Upload /> Import
            </Button>
            <Button
              variant="secondary"
              onClick={download}
              disabled={exporting || data?.total === 0}
              title="Download the products shown (every page) as a CSV file in the import template's columns"
            >
              <Download /> {exporting ? "Exporting…" : "Export"}
            </Button>
            <Link href={ADMIN_ROUTES.newProduct} className={buttonClasses()}>
              <Plus /> Add product
            </Link>
          </>
        }
      />
      {/* Loads the counts again when the list does, so it shows up right after an import. */}
      <DemoProductsNotice key={reloads} onlyIfHidingOwn />
      <Tabs value={tab} onChange={(id) => go({ tab: id })} tabs={tabs} />
      <Card bodyClassName="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <label className="relative block w-full max-w-sm">
            <span className="sr-only">Search products</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Product name or SKU"
              className="h-10 w-full rounded-xs border border-border-strong pr-3 pl-10 text-sm focus:border-accent focus:outline-none"
            />
          </label>
          <button
            type="button"
            aria-pressed={lowOnly}
            onClick={() => go({ low: !lowOnly })}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-xs border px-3.5 text-sm font-semibold transition-colors",
              lowOnly ? "border-foreground bg-foreground text-background" : "border-border-strong hover:border-foreground",
            )}
          >
            <AlertTriangle className={cn("size-4", !lowOnly && "text-sale")} />
            Running low
            {data && (
              <span className={cn("tabular rounded-full px-1.5 text-2xs", lowOnly ? "bg-background/20" : "bg-surface text-muted-foreground")}>{data.runningLow}</span>
            )}
          </button>
        </div>
        {lowOnly && (
          <p className="border-b border-border bg-surface/50 px-4 py-2.5 text-xs text-muted-foreground">
            Your products with a size or colour sold out or at {LOW_STOCK_AT} or fewer, so you know what to buy in. Demo products aren&apos;t included: their stock is only for show.
          </p>
        )}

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
          <ul aria-busy="true" aria-label="Loading products">
            {Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="border-b border-border p-4 last:border-0">
                <div className="h-14 animate-pulse rounded-xs bg-surface" />
              </li>
            ))}
          </ul>
        ) : data.products.length === 0 ? (
          <EmptyState
            title={
              q
                ? "No products match your search"
                : lowOnly
                  ? "Nothing is running low"
                  : tab === "ALL"
                    ? "No products yet"
                    : `No ${productStatusLabel(tab).toLowerCase()} products`
            }
            description={
              q
                ? "Try part of the product name or its SKU."
                : lowOnly
                  ? `None of these products have a size or colour sold out or at ${LOW_STOCK_AT} or fewer.`
                  : tab === "ALL"
                    ? "Use “Add product” to add your first one."
                    : undefined
            }
          />
        ) : (
          <div aria-busy={stale} className={cn("transition-opacity", stale && "opacity-60")}>
            {/* Phones: one card per product. */}
            <ul className="md:hidden">
              {data.products.map((p) => (
                <li key={p.id} className="flex items-center gap-3 border-b border-border p-4 last:border-0">
                  <Link href={ADMIN_ROUTES.product(p.id)} className="flex min-w-0 flex-1 items-center gap-3">
                    <Thumb product={p} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5">
                        <span className="truncate font-bold">{p.name}</span>
                        {p.source === "DEMO" && <DemoBadge />}
                      </p>
                      <p className="tabular mt-0.5 text-xs text-muted-foreground">
                        {rs(p.sellingPrice)} · <StockSummary product={p} />
                      </p>
                      <span className="mt-1 inline-block">
                        <StatusPill tone={productStatusTone(p.availability)}>{productStatusLabel(p.availability)}</StatusPill>
                      </span>
                    </div>
                  </Link>
                  <Button variant="secondary" size="sm" onClick={() => setStockFor(p)}>
                    Stock
                  </Button>
                </li>
              ))}
            </ul>

            {/* Larger screens: a table. */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="py-3 font-semibold">Category</th>
                    <th className="py-3 font-semibold">Price</th>
                    <th className="py-3 font-semibold">Stock</th>
                    <th className="py-3 font-semibold">Status</th>
                    <th className="py-3 pr-4 text-right font-semibold"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.map((p) => (
                    <tr key={p.id} className="border-b border-border last:border-0 hover:bg-surface/50">
                      <td className="px-5 py-3">
                        <Link href={ADMIN_ROUTES.product(p.id)} className="flex items-center gap-3">
                          <Thumb product={p} />
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5">
                              <span className="font-bold hover:underline">{p.name}</span>
                              {p.source === "DEMO" && <DemoBadge />}
                            </span>
                            <span className="text-xs text-muted-foreground">{p.sku}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="py-3 text-muted-foreground">{p.categoryName}</td>
                      <td className="tabular py-3">
                        <span className="font-semibold">{rs(p.sellingPrice)}</span>
                        {p.originalPrice ? <span className="block text-xs text-muted-foreground line-through">{rs(p.originalPrice)}</span> : null}
                      </td>
                      <td className="py-3">
                        <button
                          type="button"
                          onClick={() => setStockFor(p)}
                          title="Change stock"
                          aria-label={`Change stock: ${stockSummary(p)}`}
                          className="tabular -mx-2 rounded-xs px-2 py-1 text-left text-xs text-muted-foreground hover:bg-surface"
                        >
                          <StockSummary product={p} />
                        </button>
                      </td>
                      <td className="py-3">
                        <StatusPill tone={productStatusTone(p.availability)}>{productStatusLabel(p.availability)}</StatusPill>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex justify-end gap-1">
                          <Button variant="secondary" size="sm" onClick={() => setStockFor(p)}>
                            Stock
                          </Button>
                          <Link href={ADMIN_ROUTES.product(p.id)} aria-label={`Edit ${p.name}`} className="grid size-9 place-items-center rounded-sm hover:bg-surface">
                            <Pencil className="size-4" />
                          </Link>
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

      {importing && <ImportProductsDialog categories={categories} onClose={() => setImporting(false)} onImported={() => setReloads((n) => n + 1)} />}

      <StockDrawer
        product={stockFor}
        onClose={() => setStockFor(null)}
        onSaved={() => {
          setStockFor(null);
          setReloads((n) => n + 1);
        }}
      />
    </>
  );
}

type StockLoad = { status: "loading" } | { status: "ready"; product: AdminProduct } | { status: "error"; message: string };

/** Stock for every size/colour of one product. Saves only what changed. */
function StockDrawer({ product, onClose, onSaved }: { product: AdminProductSummary | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [load, setLoad] = useState<StockLoad>({ status: "loading" });
  const [stock, setStock] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shownFor, setShownFor] = useState<string | null>(null);

  // A different product was opened: start again (during render, not in an effect).
  const id = product?.id ?? null;
  if (id !== shownFor) {
    setShownFor(id);
    setLoad({ status: "loading" });
    setStock({});
    setError(null);
  }

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    getProduct(id, controller.signal)
      .then((full) => {
        setLoad({ status: "ready", product: full });
        setStock(Object.fromEntries(full.variants.map((v) => [v.id, String(v.stock)])));
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) setLoad({ status: "error", message: e instanceof AdminApiError ? e.message : "Couldn't load this product." });
      });
    return () => controller.abort();
  }, [id]);

  const full = load.status === "ready" ? load.product : null;
  const changed = full ? full.variants.filter((v) => stock[v.id] !== undefined && stock[v.id] !== String(v.stock)) : [];
  const invalid = changed.some((v) => !/^\d+$/.test(stock[v.id]));

  async function save() {
    if (!full || !changed.length || invalid) return;
    setSaving(true);
    setError(null);
    try {
      await updateStock(full.id, { variants: changed.map((v) => ({ id: v.id, stock: Number(stock[v.id]), stockWas: v.stock })) });
      await refreshShop();
      toast("Stock updated");
      onSaved();
    } catch (e) {
      setError(e instanceof AdminApiError ? (e.status === 409 ? "This product was changed meanwhile. Close and open Stock again." : e.message) : "Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer
      open={Boolean(product)}
      onClose={onClose}
      title={product ? `Stock: ${product.name}` : "Stock"}
      description="Units you have for each colour and size. 0 means sold out."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={!changed.length || invalid || saving}>
            {saving ? "Saving…" : changed.length > 1 ? `Save ${changed.length} changes` : "Save"}
          </Button>
        </>
      }
    >
      {load.status === "error" ? (
        <p className="text-sm font-semibold text-danger">{load.message}</p>
      ) : !full ? (
        <div className="grid gap-2" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-10 animate-pulse rounded-xs bg-surface" />)}
        </div>
      ) : (
        <div className="grid gap-5">
          {full.colours.map((colour) => {
            const variants = full.variants.filter((v) => v.colour === colour.name);
            if (!variants.length) return null;
            return (
              <fieldset key={colour.name} className="grid gap-2">
                <legend className="mb-2 flex items-center gap-2 text-sm font-bold">
                  <span className="size-4 rounded-full border border-border-strong" style={{ background: colour.hex }} />
                  {colour.name}
                </legend>
                {variants.map((v) => {
                  const value = stock[v.id] ?? "";
                  return (
                    <label key={v.id} className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold">{v.size}</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={value}
                        aria-label={`Stock for ${colour.name} ${v.size}`}
                        onChange={(e) => setStock((s) => ({ ...s, [v.id]: e.target.value }))}
                        className={cn(
                          "tabular h-10 w-24 rounded-xs border border-border-strong px-3 text-right text-sm focus:border-accent focus:outline-none",
                          /^\d+$/.test(value) ? stockTone(Number(value)) : "border-danger",
                        )}
                      />
                    </label>
                  );
                })}
              </fieldset>
            );
          })}
          {invalid && <p className="text-xs font-medium text-danger">Stock must be a whole number, 0 or more.</p>}
          {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
          <p className="text-xs text-muted-foreground">
            If something sells while this is open, it&apos;s taken off your new number too, so stock stays right.
          </p>
        </div>
      )}
    </Drawer>
  );
}
