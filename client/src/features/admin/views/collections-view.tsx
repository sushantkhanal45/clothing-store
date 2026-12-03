"use client";

import {
  COLLECTION_FLAGS,
  MAX_PICKED_PRODUCTS,
  newCollectionSlug,
  type AdminCollection,
  type AdminProductSummary,
  type CollectionInput,
  type CollectionSource,
  type MerchandisingFlag,
} from "@clothing-store/shared";
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Pencil, Plus, Search, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Card, Drawer, Field, IconButton, PageHeader, StatusPill, Toggle, useToast } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ROUTES } from "@/constants/routes";
import { ProductMedia } from "@/features/catalog/components/product-media";
import { cn } from "@/lib/cn";
import { productStatusLabel, productStatusTone } from "../lib/product-display";
import { refreshShop } from "../lib/refresh-shop";
import { AdminApiError } from "../services/admin-api";
import { createCollection, deleteCollection, listCollections, reorderCollections, updateCollection } from "../services/admin-collections";
import { listProducts } from "../services/admin-products";

type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; collections: AdminCollection[] };
/** What the drawer edits: a collection, or null for a new one. */
type Editing = { collection: AdminCollection | null };
type Kind = CollectionSource["kind"];

const count = (n: number, one: string, many: string) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
const messageOf = (error: unknown, fallback: string) => (error instanceof AdminApiError ? error.message : fallback);
const flagLabel = (flag: MerchandisingFlag) => COLLECTION_FLAGS.find((f) => f.flag === flag)?.label ?? flag;
/** Statuses the shop shows; drafts and archived products stay picked but aren't in the shop. */
const IN_SHOP = new Set(["ACTIVE", "OUT_OF_STOCK", "COMING_SOON"]);

/** "Products marked New arrival", "Products tagged festive", "Picked by hand". */
function describeSource(source: CollectionSource): string {
  switch (source.kind) {
    case "flag":
      return `Products marked ${flagLabel(source.flag)}`;
    case "tag":
      return `Products tagged “${source.tag}”`;
    case "manual":
      return "Picked by hand";
  }
}

/**
 * Collections: groups of products for campaigns and seasons (New Arrivals, Sale, The Festive
 * Edit…), each with its own page in the shop. A collection picks its products by a flag, by a
 * tag, or one by one. Every change saves at once.
 */
export function CollectionsView() {
  const toast = useToast();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [reloads, setReloads] = useState(0);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listCollections(controller.signal)
      .then((collections) => setLoad({ status: "ready", collections }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoad({ status: "error", message: messageOf(error, "Couldn't load the collections.") });
      });
    return () => controller.abort();
  }, [reloads]);

  const collections = load.status === "ready" ? load.collections : [];
  const taken = new Set(collections.map((c) => c.slug));

  const edit = (collection: AdminCollection | null) => {
    setEditorKey((k) => k + 1);
    setEditing({ collection });
  };

  /** Saves a change (the API answers with the whole list), then makes the shop reload its collections. Throws on failure. */
  async function apply(run: () => Promise<AdminCollection[]>, done: string) {
    setBusy(true);
    setProblem(null);
    try {
      setLoad({ status: "ready", collections: await run() });
      toast(done);
      void refreshShop("collections");
    } finally {
      setBusy(false);
    }
  }

  /** A change made from the list (move, hide, show): problems show above the list. */
  async function quick(run: () => Promise<AdminCollection[]>, done: string) {
    try {
      await apply(run, done);
    } catch (error) {
      setProblem(messageOf(error, "That didn't save. Check your connection and try again."));
      // Someone else changed the list: show theirs.
      if (error instanceof AdminApiError && (error.status === 409 || error.status === 404)) setReloads((n) => n + 1);
    }
  }

  function move(index: number, by: -1 | 1, title: string) {
    const order = collections.map((c) => c.slug);
    const [moved] = order.splice(index, 1);
    order.splice(index + by, 0, moved!);
    void quick(() => reorderCollections({ order }), `${title} moved ${by < 0 ? "up" : "down"}`);
  }

  const setVisible = (c: AdminCollection, visible: boolean) =>
    quick(
      () => updateCollection(c.slug, { title: c.title, description: c.description, visible, source: c.source }),
      `${c.title} ${visible ? "shown in" : "hidden from"} the shop`,
    );

  const existing = editing?.collection ?? null;

  return (
    <>
      <PageHeader
        title="Collections"
        description="Groups of products for campaigns and seasons, each with its own page in the shop. Changes show in the shop straight away."
        actions={
          <Button onClick={() => edit(null)} disabled={load.status !== "ready"}>
            <Plus /> Add collection
          </Button>
        }
      />

      {problem && (
        <p role="alert" className="mb-4 rounded-xs border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger">
          {problem}
        </p>
      )}

      {load.status === "error" ? (
        <Card>
          <div className="grid place-items-center gap-3 py-8 text-center">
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
        </Card>
      ) : load.status === "loading" ? (
        <div className="grid gap-3" aria-busy="true" aria-label="Loading collections">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-[4.25rem] animate-pulse rounded-md bg-surface" />
          ))}
        </div>
      ) : collections.length === 0 ? (
        <Card>
          <div className="grid place-items-center gap-3 py-8 text-center">
            <p className="text-sm font-semibold">No collections yet</p>
            <p className="max-w-sm text-xs text-muted-foreground">Add one for a sale, a season or a festival, and link to it from the home page.</p>
          </div>
        </Card>
      ) : (
        <Card bodyClassName="p-0">
          <ul>
            {collections.map((c, i) => (
              <li key={c.slug} className="flex items-center gap-1 border-b border-border p-2 last:border-0 sm:gap-2 sm:p-3">
                <button type="button" onClick={() => edit(c)} disabled={busy} className="min-w-0 flex-1 rounded-sm py-1 pl-2 text-left hover:bg-surface/60">
                  <span className={cn("block truncate font-bold", !c.visible && "text-muted-foreground")}>{c.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {describeSource(c.source)} · {count(c.products, "product", "products")} in the shop
                  </span>
                </button>
                {!c.visible && <StatusPill>Hidden</StatusPill>}
                <IconButton label={c.visible ? `Hide ${c.title} from the shop` : `Show ${c.title} in the shop`} disabled={busy} onClick={() => void setVisible(c, !c.visible)}>
                  {c.visible ? <Eye /> : <EyeOff />}
                </IconButton>
                <IconButton label={`Move ${c.title} up`} disabled={busy || i === 0} onClick={() => move(i, -1, c.title)}>
                  <ArrowUp />
                </IconButton>
                <IconButton label={`Move ${c.title} down`} disabled={busy || i === collections.length - 1} onClick={() => move(i, 1, c.title)}>
                  <ArrowDown />
                </IconButton>
                <IconButton label={`Edit ${c.title}`} disabled={busy} onClick={() => edit(c)}>
                  <Pencil />
                </IconButton>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Drawer
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={existing ? `Edit ${existing.title}` : "New collection"}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="collection-form" disabled={busy}>
              {busy ? "Saving…" : existing ? "Save" : "Add collection"}
            </Button>
          </>
        }
      >
        {editing && (
          <CollectionEditor
            key={editorKey}
            collection={existing}
            taken={taken}
            busy={busy}
            onSave={async (run, done) => {
              await apply(run, done);
              setEditing(null);
            }}
          />
        )}
      </Drawer>
    </>
  );
}

function CollectionEditor({
  collection,
  taken,
  busy,
  onSave,
}: {
  collection: AdminCollection | null;
  taken: ReadonlySet<string>;
  busy: boolean;
  onSave: (run: () => Promise<AdminCollection[]>, done: string) => Promise<void>;
}) {
  const source = collection?.source;
  const [title, setTitle] = useState(collection?.title ?? "");
  const [description, setDescription] = useState(collection?.description ?? "");
  const [visible, setVisible] = useState(collection?.visible ?? true);
  const [kind, setKind] = useState<Kind>(source?.kind ?? "flag");
  const [flag, setFlag] = useState<MerchandisingFlag>(source?.kind === "flag" ? source.flag : "newArrival");
  const [tag, setTag] = useState(source?.kind === "tag" ? source.tag : "");
  const [picked, setPicked] = useState<AdminProductSummary[]>(collection?.picked ?? []);
  const [error, setError] = useState<{ message: string; on?: "title" | "tag" } | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const slug = collection?.slug ?? (title.trim() ? newCollectionSlug(title.trim(), taken) : null);

  async function save(run: () => Promise<AdminCollection[]>, done: string) {
    setError(null);
    try {
      await onSave(run, done);
    } catch (problem) {
      const onTitle = problem instanceof AdminApiError ? problem.details.find((issue) => issue.path[0] === "title") : undefined;
      setError(
        onTitle
          ? { message: onTitle.message, on: "title" }
          : { message: messageOf(problem, "That didn't save. Check your connection and try again.") },
      );
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return setError({ message: "Enter a title", on: "title" });
    const trimmedTag = tag.trim().toLowerCase();
    if (kind === "tag" && !trimmedTag) return setError({ message: "Enter the tag products need to have", on: "tag" });
    const input: CollectionInput = {
      title: trimmedTitle,
      description: description.trim(),
      visible,
      source:
        kind === "flag"
          ? { kind, flag }
          : kind === "tag"
            ? { kind, tag: trimmedTag }
            : { kind, productSlugs: picked.map((product) => product.slug) },
    };
    if (collection) void save(() => updateCollection(collection.slug, input), `${trimmedTitle} saved`);
    else void save(() => createCollection(input), `${trimmedTitle} added`);
  }

  return (
    <form id="collection-form" onSubmit={submit} noValidate className="grid gap-5">
      {error && !error.on && (
        <p role="alert" className="rounded-xs border border-danger/30 bg-danger/5 px-3 py-2.5 text-sm font-semibold text-danger">
          {error.message}
        </p>
      )}
      <Input
        label="Title"
        value={title}
        maxLength={60}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="e.g. Dashain Edit"
        error={error?.on === "title" ? error.message : undefined}
      />
      <Textarea
        label="Description (optional)"
        rows={3}
        maxLength={300}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        hint="Shown at the top of the collection's page."
      />

      <fieldset className="grid gap-3">
        <legend className="mb-1.5 text-xs font-semibold">Which products are in it</legend>
        <div className="grid grid-cols-3 gap-1 rounded-sm bg-surface p-1" role="radiogroup" aria-label="Which products are in it">
          {(
            [
              ["flag", "By flag"],
              ["tag", "By tag"],
              ["manual", "Pick by hand"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={kind === value}
              onClick={() => setKind(value)}
              className={cn(
                "h-9 rounded-xs px-2 text-sm font-semibold transition-colors",
                kind === value ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {kind === "flag" && (
          <Field label="Flag" hint="Every product with this ticked in its form (Products › edit › Labels & placement) is in the collection.">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Flag">
              {COLLECTION_FLAGS.map((f) => (
                <button
                  key={f.flag}
                  type="button"
                  role="radio"
                  aria-checked={flag === f.flag}
                  onClick={() => setFlag(f.flag)}
                  className={cn(
                    "h-9 rounded-xs border px-3 text-sm font-semibold transition-colors",
                    flag === f.flag ? "border-foreground bg-foreground text-background" : "border-border-strong hover:border-foreground",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </Field>
        )}

        {kind === "tag" && (
          <Input
            label="Tag"
            value={tag}
            maxLength={40}
            onChange={(e) => setTag(e.target.value)}
            placeholder="e.g. dashain"
            hint="Every product with this tag is in the collection. The product form offers it under “Also show in”."
            error={error?.on === "tag" ? error.message : undefined}
          />
        )}

        {kind === "manual" && <ProductPicker picked={picked} onChange={setPicked} />}
      </fieldset>

      <Toggle label="Show in the shop" description="Hidden: its page is gone. Its products still show everywhere else." checked={visible} onChange={setVisible} />

      {slug && (
        <div className="text-xs">
          <p className="font-semibold">Page address</p>
          <p className="mt-0.5 break-all text-muted-foreground">
            {collection?.visible ? (
              <a href={ROUTES.collection(slug)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground">
                {ROUTES.collection(slug)} <ExternalLink className="size-3" />
              </a>
            ) : (
              ROUTES.collection(slug)
            )}
          </p>
          <p className="mt-1 text-muted-foreground">
            {collection ? "It stays the same if you rename this, so links keep working." : "Made from the title now. It stays the same if you rename this later."}
          </p>
        </div>
      )}

      {collection && (
        <div className="grid gap-2 border-t border-border pt-5">
          <p className="text-sm font-semibold">Delete collection</p>
          {confirmingDelete ? (
            <div className="grid gap-2">
              <p className="text-xs text-muted-foreground">
                Delete {collection.title}? Its products stay in the shop, but its page goes, so any link to {ROUTES.collection(collection.slug)} (in the menu or on the
                home page) will lead nowhere. This can&apos;t be undone; hiding it instead keeps it for later.
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  className="border-danger text-danger hover:bg-danger/5"
                  onClick={() => void save(() => deleteCollection(collection.slug), `${collection.title} deleted`)}
                >
                  Delete {collection.title}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmingDelete(false)}>
                  Keep it
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <Button variant="secondary" size="sm" className="border-danger text-danger hover:bg-danger/5" onClick={() => setConfirmingDelete(true)}>
                Delete {collection.title}
              </Button>
            </div>
          )}
        </div>
      )}
    </form>
  );
}

function Thumb({ product }: { product: AdminProductSummary }) {
  return (
    <span className="relative aspect-[3/4] w-9 shrink-0 overflow-hidden rounded-xs bg-surface">
      {product.image && <ProductMedia image={product.image} sizes="36px" />}
    </span>
  );
}

type Search = { status: "idle" } | { status: "loading" } | { status: "error" } | { status: "done"; products: AdminProductSummary[] };

/** The hand-picked products, in the order the shop shows them, and a search to add more. */
function ProductPicker({ picked, onChange }: { picked: AdminProductSummary[]; onChange: (picked: AdminProductSummary[]) => void }) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<Search>({ status: "idle" });
  const pickedSlugs = new Set(picked.map((p) => p.slug));
  const full = picked.length >= MAX_PICKED_PRODUCTS;

  useEffect(() => {
    const q = query.trim();
    const controller = new AbortController();
    // Waits for a pause in typing; an empty box searches nothing.
    const timer = setTimeout(
      () => {
        if (!q) return setSearch({ status: "idle" });
        setSearch({ status: "loading" });
        listProducts({ q }, controller.signal)
          .then((list) => setSearch({ status: "done", products: list.products }))
          .catch(() => {
            if (!controller.signal.aborted) setSearch({ status: "error" });
          });
      },
      q ? 250 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const move = (index: number, by: -1 | 1) => {
    const next = [...picked];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved!);
    onChange(next);
  };

  return (
    <div className="grid gap-3">
      <div>
        <p className="text-xs font-semibold">
          Picked products <span className="font-normal text-muted-foreground">({picked.length})</span>
        </p>
        {picked.length === 0 ? (
          <p className="mt-1 text-xs text-muted-foreground">None yet. Search below to add products; the shop shows them in this order.</p>
        ) : (
          <ul className="mt-1.5 rounded-sm border border-border">
            {picked.map((product, i) => (
              <li key={product.slug} className="flex items-center gap-2 border-b border-border p-1.5 pl-2 last:border-0">
                <Thumb product={product} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{product.name}</span>
                  {!IN_SHOP.has(product.availability) && (
                    <span className="block text-xs text-muted-foreground">{productStatusLabel(product.availability)}: not in the shop until published</span>
                  )}
                </span>
                <IconButton label={`Move ${product.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </IconButton>
                <IconButton label={`Move ${product.name} down`} disabled={i === picked.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown />
                </IconButton>
                <IconButton label={`Remove ${product.name}`} onClick={() => onChange(picked.filter((p) => p.slug !== product.slug))}>
                  <X />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-1.5">
        <label htmlFor="collection-product-search" className="text-xs font-semibold">
          Add products
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            id="collection-product-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // Enter searches; it doesn't submit the collection.
              if (e.key === "Enter") e.preventDefault();
            }}
            placeholder="Search by name or SKU"
            disabled={full}
            className="h-11 w-full rounded-xs border border-border-strong bg-background pr-3 pl-9 text-sm outline-none focus-visible:border-foreground disabled:opacity-50"
          />
        </div>
        {full && <p className="text-xs text-muted-foreground">A collection can hold up to {MAX_PICKED_PRODUCTS} hand-picked products.</p>}
        <div aria-live="polite">
          {search.status === "loading" && <p className="py-2 text-xs text-muted-foreground">Searching…</p>}
          {search.status === "error" && <p className="py-2 text-xs font-semibold text-danger">Couldn&apos;t search the products. Check your connection.</p>}
          {search.status === "done" &&
            (search.products.length === 0 ? (
              <p className="py-2 text-xs text-muted-foreground">No products match “{query.trim()}”.</p>
            ) : (
              <ul className="rounded-sm border border-border">
                {search.products.map((product) => {
                  const added = pickedSlugs.has(product.slug);
                  return (
                    <li key={product.slug} className="flex items-center gap-2 border-b border-border p-1.5 pl-2 last:border-0">
                      <Thumb product={product} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{product.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{product.categoryName}</span>
                      </span>
                      {!IN_SHOP.has(product.availability) && <StatusPill tone={productStatusTone(product.availability)}>{productStatusLabel(product.availability)}</StatusPill>}
                      <Button
                        variant={added ? "ghost" : "secondary"}
                        size="sm"
                        disabled={added || full}
                        aria-label={added ? `${product.name} is picked` : `Add ${product.name}`}
                        onClick={() => onChange([...picked, product])}
                      >
                        {added ? "Added" : "Add"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ))}
        </div>
      </div>
    </div>
  );
}
