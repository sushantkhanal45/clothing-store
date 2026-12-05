"use client";

import { categoryPhotoSchema, newCategorySlug, type AdminCategoryItem, type AdminDepartment } from "@clothing-store/shared";
import { ArrowDown, ArrowUp, ChevronRight, Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Card, Drawer, IconButton, PageHeader, StatusPill, Toggle, useToast } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";
import { CategoryPhotoField } from "../components/category-photo-field";
import { refreshShop } from "../lib/refresh-shop";
import { AdminApiError } from "../services/admin-api";
import { createCategory, deleteCategory, listCategories, reorderCategories, updateCategory } from "../services/admin-categories";

type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; departments: AdminDepartment[] };

/** What the drawer edits. `department` is the department a category is in (null for a department). */
type Editing = { item: AdminCategoryItem | null; department: AdminDepartment | null; categories: number };

const count = (n: number, one: string, many: string) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
const messageOf = (error: unknown, fallback: string) => (error instanceof AdminApiError ? error.message : fallback);

/**
 * Categories: the departments (Women, Men…) and the categories inside them, which make the shop's
 * menu and category pages and are what a product is filed under. Every change saves at once.
 */
export function CategoriesView() {
  const toast = useToast();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [reloads, setReloads] = useState(0);
  // Open departments; null: the first one, until the admin opens or closes one.
  const [open, setOpen] = useState<string[] | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listCategories(controller.signal)
      .then((departments) => setLoad({ status: "ready", departments }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoad({ status: "error", message: messageOf(error, "Couldn't load the categories.") });
      });
    return () => controller.abort();
  }, [reloads]);

  const departments = load.status === "ready" ? load.departments : [];
  const expanded = open ?? departments.slice(0, 1).map((d) => d.slug);
  const toggle = (slug: string) => setOpen(expanded.includes(slug) ? expanded.filter((s) => s !== slug) : [...expanded, slug]);
  const taken = new Set(departments.flatMap((d) => [d.slug, ...d.children.map((c) => c.slug)]));

  const edit = (next: Editing) => {
    setEditorKey((k) => k + 1);
    setEditing(next);
  };

  /** Saves a change (the API answers with the whole list), then makes the shop reload its menu and product names. Throws on failure. */
  async function apply(run: () => Promise<AdminDepartment[]>, done: string) {
    setBusy(true);
    setProblem(null);
    try {
      setLoad({ status: "ready", departments: await run() });
      toast(done);
      void Promise.all([refreshShop("store"), refreshShop("products")]);
    } finally {
      setBusy(false);
    }
  }

  /** A change made from the list (move, hide, show): problems show above the list. */
  async function quick(run: () => Promise<AdminDepartment[]>, done: string) {
    try {
      await apply(run, done);
    } catch (error) {
      setProblem(messageOf(error, "That didn't save. Check your connection and try again."));
      // Someone else changed the list: show theirs.
      if (error instanceof AdminApiError && (error.status === 409 || error.status === 404)) setReloads((n) => n + 1);
    }
  }

  function move(siblings: { slug: string }[], index: number, by: -1 | 1, parent: string | null, name: string) {
    const order = siblings.map((s) => s.slug);
    const [moved] = order.splice(index, 1);
    order.splice(index + by, 0, moved!);
    void quick(() => reorderCategories({ parent, order }), `${name} moved ${by < 0 ? "up" : "down"}`);
  }

  const setVisible = (item: AdminCategoryItem, visible: boolean) =>
    quick(() => updateCategory(item.slug, { name: item.name, description: item.description, visible }), `${item.name} ${visible ? "shown in" : "hidden from"} the shop`);

  const existing = editing?.item ?? null;
  const noun = editing?.department ? "category" : "department";

  return (
    <>
      <PageHeader
        title="Categories"
        description="Departments and the categories inside them make the shop's menu, and every product goes in one. Changes show in the shop straight away."
        actions={
          <Button onClick={() => edit({ item: null, department: null, categories: 0 })} disabled={load.status !== "ready"}>
            <Plus /> Add department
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
        <div className="grid gap-3" aria-busy="true" aria-label="Loading categories">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-[4.25rem] animate-pulse rounded-md bg-surface" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3">
          {departments.map((department, i) => {
            const isOpen = expanded.includes(department.slug);
            return (
              <Card key={department.slug} bodyClassName="p-0">
                <div className="flex items-center gap-1 p-2 sm:gap-2 sm:p-3">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`department-${department.slug}`}
                    onClick={() => toggle(department.slug)}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-sm text-left hover:bg-surface/60 sm:gap-3"
                  >
                    <span className="grid size-9 shrink-0 place-items-center">
                      <ChevronRight className={cn("size-4 transition-transform", isOpen && "rotate-90")} />
                    </span>
                    <span className="min-w-0 py-1">
                      <span className={cn("block truncate font-bold", !department.visible && "text-muted-foreground")}>{department.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {count(department.children.length, "category", "categories")} · {count(department.products, "product", "products")}
                      </span>
                    </span>
                  </button>
                  {!department.visible && <StatusPill>Hidden</StatusPill>}
                  <IconButton label={`Move ${department.name} up`} disabled={busy || i === 0} onClick={() => move(departments, i, -1, null, department.name)}>
                    <ArrowUp />
                  </IconButton>
                  <IconButton
                    label={`Move ${department.name} down`}
                    disabled={busy || i === departments.length - 1}
                    onClick={() => move(departments, i, 1, null, department.name)}
                  >
                    <ArrowDown />
                  </IconButton>
                  <IconButton label={`Edit ${department.name}`} disabled={busy} onClick={() => edit({ item: department, department: null, categories: department.children.length })}>
                    <Pencil />
                  </IconButton>
                </div>

                {isOpen && (
                  <ul id={`department-${department.slug}`} className="border-t border-border bg-surface/40">
                    {!department.visible && department.children.length > 0 && (
                      <li className="border-b border-border px-4 py-2.5 text-xs text-muted-foreground sm:pl-14">
                        {department.name} is hidden, so none of these are in the shop&apos;s menu.
                      </li>
                    )}
                    {department.children.map((category, j) => (
                      <li key={category.slug} className="flex items-center gap-1 border-b border-border py-1.5 pr-2 pl-4 sm:gap-2 sm:pr-3 sm:pl-14">
                        <span className="min-w-0 flex-1 py-1">
                          <span className={cn("block truncate text-sm font-semibold", !category.visible && "text-muted-foreground")}>{category.name}</span>
                          <span className="block text-xs text-muted-foreground">{count(category.products, "product", "products")}</span>
                        </span>
                        {!category.visible && <StatusPill>Hidden</StatusPill>}
                        <IconButton
                          label={category.visible ? `Hide ${category.name} from the shop` : `Show ${category.name} in the shop`}
                          disabled={busy}
                          onClick={() => void setVisible(category, !category.visible)}
                        >
                          {category.visible ? <Eye /> : <EyeOff />}
                        </IconButton>
                        <IconButton
                          label={`Move ${category.name} up`}
                          disabled={busy || j === 0}
                          onClick={() => move(department.children, j, -1, department.slug, category.name)}
                        >
                          <ArrowUp />
                        </IconButton>
                        <IconButton
                          label={`Move ${category.name} down`}
                          disabled={busy || j === department.children.length - 1}
                          onClick={() => move(department.children, j, 1, department.slug, category.name)}
                        >
                          <ArrowDown />
                        </IconButton>
                        <IconButton label={`Edit ${category.name}`} disabled={busy} onClick={() => edit({ item: category, department, categories: 0 })}>
                          <Pencil />
                        </IconButton>
                      </li>
                    ))}
                    {department.children.length === 0 && (
                      <li className="border-b border-border px-4 py-3 text-sm text-muted-foreground sm:pl-14">No categories yet. Products go in a category, so add one.</li>
                    )}
                    <li className="px-2 py-2 sm:pl-12">
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => edit({ item: null, department, categories: 0 })}>
                        <Plus /> Add category to {department.name}
                      </Button>
                    </li>
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Drawer
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={existing ? `Edit ${existing.name}` : editing?.department ? `New category in ${editing.department.name}` : "New department"}
        description={existing ? (editing?.department ? `Category in ${editing.department.name}` : "Department") : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="category-form" disabled={busy}>
              {busy ? "Saving…" : existing ? "Save" : `Add ${noun}`}
            </Button>
          </>
        }
      >
        {editing && (
          <CategoryEditor
            key={editorKey}
            editing={editing}
            taken={taken}
            busy={busy}
            onSave={async (run, done) => {
              await apply(run, done);
              if (editing.department && !expanded.includes(editing.department.slug)) setOpen([...expanded, editing.department.slug]);
              setEditing(null);
            }}
          />
        )}
      </Drawer>
    </>
  );
}

function CategoryEditor({
  editing,
  taken,
  busy,
  onSave,
}: {
  editing: Editing;
  taken: ReadonlySet<string>;
  busy: boolean;
  onSave: (run: () => Promise<AdminDepartment[]>, done: string) => Promise<void>;
}) {
  const { item, department } = editing;
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [image, setImage] = useState(item?.image ?? "");
  const [visible, setVisible] = useState(item?.visible ?? true);
  // `field`: the box the problem is about; without one it shows above the form.
  const [error, setError] = useState<{ message: string; field?: "name" | "image" } | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const slug = item?.slug ?? (name.trim() ? newCategorySlug(name.trim(), department?.slug ?? null, taken) : null);

  async function save(run: () => Promise<AdminDepartment[]>, done: string) {
    setError(null);
    try {
      await onSave(run, done);
    } catch (problem) {
      const issue = problem instanceof AdminApiError ? problem.details.find((detail) => detail.path[0] === "name" || detail.path[0] === "image") : undefined;
      setError({
        message: issue?.message ?? messageOf(problem, "That didn't save. Check your connection and try again."),
        field: issue?.path[0] as "name" | "image" | undefined,
      });
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const input = { name: name.trim(), description: description.trim(), image: image.trim(), visible };
    if (!input.name) return setError({ message: "Enter a name", field: "name" });
    const photo = categoryPhotoSchema.safeParse(input.image);
    if (!photo.success) return setError({ message: photo.error.issues[0]?.message ?? "Use a full link starting with https://", field: "image" });
    if (item) void save(() => updateCategory(item.slug, input), `${input.name} saved`);
    else void save(() => createCategory({ ...input, parent: department?.slug ?? null }), `${input.name} added`);
  }

  // Only an empty category, or a department without categories, can be deleted.
  const blocker = !item
    ? null
    : department
      ? item.products > 0 &&
        `${item.products === 1 ? "1 product is" : `${item.products.toLocaleString("en-IN")} products are`} in ${item.name}. To delete it, move ${item.products === 1 ? "that product" : "them"} to another category first, or hide ${item.name} instead.`
      : editing.categories > 0 &&
        `To delete ${item.name}, first delete its ${count(editing.categories, "category", "categories")}, or hide ${item.name} instead.`;

  return (
    <form id="category-form" onSubmit={submit} noValidate className="grid gap-5">
      {error && !error.field && (
        <p role="alert" className="rounded-xs border border-danger/30 bg-danger/5 px-3 py-2.5 text-sm font-semibold text-danger">
          {error.message}
        </p>
      )}
      <Input
        label="Name"
        value={name}
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
        placeholder={department ? "e.g. Sarees" : "e.g. Ethnic Wear"}
        error={error?.field === "name" ? error.message : undefined}
      />
      <Textarea
        label="Description (optional)"
        rows={3}
        maxLength={300}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        hint="Shown at the top of its page in the shop. Left empty, the shop writes a short line."
      />
      <CategoryPhotoField
        value={image}
        onChange={(next) => {
          setImage(next);
          if (error?.field === "image") setError(null);
        }}
        slug={item && item.products > 0 ? item.slug : null}
        error={error?.field === "image" ? error.message : undefined}
      />
      <Toggle
        label="Show in the shop"
        description={
          department
            ? `Hidden: it leaves the menu and its page is gone. Its products still show in Shop all, search and ${department.name}.`
            : "Hidden: it leaves the menu, and its page and its categories' pages are gone. Its products still show in Shop all and search."
        }
        checked={visible}
        onChange={setVisible}
      />
      {slug && (
        <div className="text-xs">
          <p className="font-semibold">Page address</p>
          <p className="mt-0.5 break-all text-muted-foreground">{ROUTES.category(slug)}</p>
          <p className="mt-1 text-muted-foreground">
            {item ? "It stays the same if you rename this, so links keep working." : "Made from the name now. It stays the same if you rename this later."}
          </p>
          {department && (
            <p className="mt-2 text-muted-foreground">
              Code for the bulk import file&apos;s Category column: <span className="font-semibold text-foreground">{slug}</span>
            </p>
          )}
        </div>
      )}

      {item && (
        <div className="grid gap-2 border-t border-border pt-5">
          <p className="text-sm font-semibold">Delete {department ? "category" : "department"}</p>
          {blocker ? (
            <p className="text-xs text-muted-foreground">{blocker}</p>
          ) : confirmingDelete ? (
            <div className="grid gap-2">
              <p className="text-xs text-muted-foreground">Delete {item.name}? This can&apos;t be undone.</p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  className="border-danger text-danger hover:bg-danger/5"
                  onClick={() => void save(() => deleteCategory(item.slug), `${item.name} deleted`)}
                >
                  Delete {item.name}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmingDelete(false)}>
                  Keep it
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <Button variant="secondary" size="sm" className="border-danger text-danger hover:bg-danger/5" onClick={() => setConfirmingDelete(true)}>
                Delete {item.name}
              </Button>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
