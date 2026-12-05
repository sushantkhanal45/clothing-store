"use client";

import { tileCategory, type AdminCategoryItem, type AdminDepartment, type HomepageConfiguration } from "@clothing-store/shared";
import { ArrowDown, ArrowUp, ImageOff, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, IconButton, StatusPill, Toggle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ADMIN_ROUTES } from "@/constants/routes";
import { resizable } from "@/features/catalog/components/product-media";
import { AdminApiError } from "../../services/admin-api";
import { listCategories } from "../../services/admin-categories";

export type CategoryTilesSection = Extract<HomepageConfiguration["sections"][number], { type: "category-tiles" }>;
type Tile = CategoryTilesSection["tiles"][number];

/** The most tiles a section can have (the homepage's schema). */
const MAX_TILES = 20;

type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; departments: AdminDepartment[] };

/** A department or category, its department (null for a department), and whether the shop shows it. */
type Found = { item: AdminCategoryItem; department: AdminDepartment | null; shown: boolean };

/** What the homepage shows for a tile, and why it might not show. */
type Row = { name: string; where: string; image?: string; problem?: string; note?: string };

function describe(tile: Tile, found: Found | undefined): Row {
  if (!("category" in tile)) {
    return { name: tile.label, where: `Link to ${tile.href}`, image: tile.image, note: "A link from an earlier version of the homepage. It stays as it is." };
  }
  if (!found) return { name: tile.category, where: "Deleted in Categories", problem: "The shop leaves this tile out. Remove it." };
  const { item, department, shown } = found;
  const where = department ? `In ${department.name}` : "Department";
  if (!shown) {
    const why = department && !department.visible ? `${department.name} is hidden` : "It's hidden";
    return { name: item.name, where, image: item.image, problem: `${why} in Categories, so the shop leaves this tile out.` };
  }
  if (item.products === 0) return { name: item.name, where, image: item.image, problem: "No products yet, so the shop leaves this tile out until it has some." };
  if (!item.image) return { name: item.name, where, note: "No photo of its own: the shop shows a photo of a product in it." };
  return { name: item.name, where, image: item.image };
}

/**
 * Homepage › Shop by category: which departments and categories have a photo tile, in order. A
 * tile shows the category's current name and photo (set in Categories), so a rename or a new
 * photo shows without publishing the homepage again.
 */
export function CategoryTilesEditor({ section, onChange }: { section: CategoryTilesSection; onChange: (section: CategoryTilesSection) => void }) {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [reloads, setReloads] = useState(0);
  const [adding, setAdding] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    listCategories(controller.signal)
      .then((departments) => setLoad({ status: "ready", departments }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoad({ status: "error", message: error instanceof AdminApiError ? error.message : "Couldn't load the categories." });
      });
    return () => controller.abort();
  }, [reloads]);

  const departments = load.status === "ready" ? load.departments : [];
  const bySlug = new Map<string, Found>(
    departments.flatMap((department) => [
      [department.slug, { item: department, department: null, shown: department.visible }] as const,
      ...department.children.map((child) => [child.slug, { item: child, department, shown: department.visible && child.visible }] as const),
    ]),
  );

  // An older tile that links to a category page becomes that category's tile with the next change.
  const tiles: Tile[] = section.tiles.map((tile) => {
    const slug = tileCategory(tile);
    return slug === null ? tile : { category: slug };
  });
  const added = new Set(tiles.flatMap((tile) => ("category" in tile ? [tile.category] : [])));
  const full = tiles.length >= MAX_TILES;

  const setTiles = (next: Tile[]) => onChange({ ...section, tiles: next });
  const move = (index: number, by: -1 | 1) => {
    const next = [...tiles];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved!);
    setTiles(next);
  };
  const add = () => {
    if (!adding || added.has(adding) || full) return;
    setTiles([...tiles, { category: adding }]);
    setAdding("");
  };

  return (
    <div className="grid max-w-3xl gap-5">
      <Card title="Shop by category" description="Photo tiles on the homepage that open a department or category.">
        <div className="grid gap-4">
          <Toggle label="Show Shop by category" checked={section.enabled} onChange={(enabled) => onChange({ ...section, enabled })} />
          <Input
            label="Heading"
            value={section.heading}
            maxLength={500}
            onChange={(event) => onChange({ ...section, heading: event.target.value })}
            error={section.heading.trim() ? undefined : "Enter a heading. The homepage can't be published without one."}
          />
        </div>
      </Card>

      <Card title="Tiles" description={`In the order the homepage shows them: ${tiles.length} of ${MAX_TILES}.`} bodyClassName="p-0">
        {load.status === "error" ? (
          <div className="grid justify-items-start gap-3 p-5">
            <p role="alert" className="text-sm text-danger">
              {load.message}
            </p>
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
        ) : load.status === "loading" ? (
          <div aria-busy="true" aria-label="Loading the categories" className="grid gap-2 p-4">
            {tiles.map((_, index) => (
              <div key={index} className="h-[4.75rem] animate-pulse rounded-sm bg-surface" />
            ))}
          </div>
        ) : (
          <ul>
            {tiles.map((tile, index) => {
              const row = describe(tile, "category" in tile ? bySlug.get(tile.category) : undefined);
              return (
                <li key={`${index}-${"category" in tile ? tile.category : tile.href}`} className="flex items-center gap-3 border-b border-border px-4 py-3">
                  <span className="w-5 shrink-0 text-xs font-bold text-subtle-foreground">{index + 1}</span>
                  <span className="relative aspect-[3/4] w-11 shrink-0 overflow-hidden rounded-xs border border-border bg-surface">
                    {row.image ? (
                      <Image src={row.image} alt="" fill sizes="44px" unoptimized={!resizable(row.image)} className="object-cover" />
                    ) : (
                      <span className="grid size-full place-items-center text-subtle-foreground">
                        <ImageOff className="size-4" />
                      </span>
                    )}
                  </span>
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold">{row.name}</span>
                      {row.problem && <StatusPill tone="amber">Not shown</StatusPill>}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">{row.where}</span>
                    {(row.problem ?? row.note) && <span className="text-xs text-muted-foreground">{row.problem ?? row.note}</span>}
                  </span>
                  <IconButton label={`Move ${row.name} up`} disabled={index === 0} onClick={() => move(index, -1)}>
                    <ArrowUp />
                  </IconButton>
                  <IconButton label={`Move ${row.name} down`} disabled={index === tiles.length - 1} onClick={() => move(index, 1)}>
                    <ArrowDown />
                  </IconButton>
                  <IconButton
                    label={tiles.length === 1 ? "The section needs at least one tile. To hide it, turn it off above." : `Remove ${row.name}`}
                    disabled={tiles.length === 1}
                    onClick={() => setTiles(tiles.filter((_, i) => i !== index))}
                    className="text-danger"
                  >
                    <Trash2 />
                  </IconButton>
                </li>
              );
            })}
          </ul>
        )}

        <div className="grid gap-2 p-4">
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Department or category to add"
              value={adding}
              disabled={load.status !== "ready" || full}
              onChange={(event) => setAdding(event.target.value)}
              className="h-10 min-w-0 flex-1 cursor-pointer rounded-xs border border-border-strong bg-background px-3 text-sm focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:bg-surface"
            >
              <option value="">Choose a department or category</option>
              {departments.map((department) => (
                <optgroup key={department.slug} label={department.visible ? department.name : `${department.name} (hidden)`}>
                  <option value={department.slug} disabled={added.has(department.slug)}>
                    Everything in {department.name}
                    {added.has(department.slug) ? " (added)" : ""}
                  </option>
                  {department.children.map((child) => (
                    <option key={child.slug} value={child.slug} disabled={added.has(child.slug)}>
                      {child.name}
                      {!child.visible ? " (hidden)" : ""}
                      {added.has(child.slug) ? " (added)" : ""}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <Button variant="secondary" disabled={!adding || full} onClick={add}>
              <Plus /> Add tile
            </Button>
          </div>
          {full && <p className="text-xs text-muted-foreground">That&apos;s the most tiles the section can have ({MAX_TILES}).</p>}
        </div>
      </Card>

      <p className="text-xs text-muted-foreground">
        A tile&apos;s name and photo come from{" "}
        <Link href={ADMIN_ROUTES.categories} className="font-semibold text-foreground underline underline-offset-4 hover:text-accent">
          Categories
        </Link>
        , and changes there show in the shop straight away. Changes on this page show after <span className="font-semibold">Publish changes</span>.
      </p>
    </div>
  );
}
