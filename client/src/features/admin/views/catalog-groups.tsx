"use client";

/* eslint-disable @next/next/no-img-element */
import { ChevronRight, Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, Drawer, Field, PageHeader, SingleImage, StatusPill, Toggle, useToast } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { categories, collections } from "../data/mock";

type Item = { id?: string; name: string; slug: string; products: number; visible: boolean; image?: string; description?: string; parent?: string };

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Categories (with sub-categories) and Collections share one screen pattern: list + slide-over editor. */
export function CatalogGroups({ kind }: { kind: "category" | "collection" }) {
  const toast = useToast();
  const isCat = kind === "category";
  const noun = isCat ? "category" : "collection";
  const [editing, setEditing] = useState<Item | null>(null);
  const [open, setOpen] = useState<string[]>(["women"]);
  const [visible, setVisible] = useState(true);

  const edit = (item: Item) => {
    setEditing(item);
    setVisible(item.visible);
  };
  const blank: Item = { name: "", slug: "", products: 0, visible: true };

  return (
    <>
      <PageHeader
        title={isCat ? "Categories" : "Collections"}
        description={isCat ? "Organise the shop into categories and sub-categories." : "Hand-picked groups of products for campaigns and seasons."}
        actions={<Button onClick={() => edit(blank)}><Plus /> Add {noun}</Button>}
      />

      {isCat ? (
        <div className="grid gap-3">
          {categories.map((c) => {
            const expanded = open.includes(c.id);
            return (
              <Card key={c.id} bodyClassName="p-0">
                <div className="flex items-center gap-3 p-3.5">
                  <button aria-label={expanded ? "Collapse" : "Expand"} aria-expanded={expanded} onClick={() => setOpen((o) => (expanded ? o.filter((x) => x !== c.id) : [...o, c.id]))} className="grid size-9 place-items-center rounded-sm hover:bg-surface">
                    <ChevronRight className={cn("size-4 transition-transform", expanded && "rotate-90")} />
                  </button>
                  <img src={c.image} alt="" className="size-12 rounded-sm bg-surface object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.children.length} sub-categories · {c.products} products</p>
                  </div>
                  <StatusPill tone={c.visible ? "green" : "grey"}>{c.visible ? "Visible" : "Hidden"}</StatusPill>
                  <Button variant="secondary" size="sm" onClick={() => edit({ ...c })}><Pencil /> Edit</Button>
                </div>
                {expanded && (
                  <ul className="border-t border-border bg-surface/40">
                    {c.children.map((k) => (
                      <li key={k.id} className="flex items-center gap-3 border-b border-border py-2.5 pr-3.5 pl-16 last:border-0">
                        <span className="flex-1 text-sm font-semibold">{k.name}</span>
                        <span className="text-xs text-muted-foreground">{k.products} products</span>
                        <button aria-label={k.visible ? "Hide" : "Show"} className="grid size-8 place-items-center rounded-sm text-muted-foreground hover:bg-surface hover:text-foreground" onClick={() => toast(`${k.name} visibility toggled`)}>
                          {k.visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                        </button>
                        <button aria-label={`Edit ${k.name}`} className="grid size-8 place-items-center rounded-sm text-muted-foreground hover:bg-surface hover:text-foreground" onClick={() => edit({ ...k, parent: c.name })}><Pencil className="size-4" /></button>
                      </li>
                    ))}
                    <li className="py-2 pl-16"><Button variant="ghost" size="sm" onClick={() => edit({ ...blank, parent: c.name })}><Plus /> Add sub-category to {c.name}</Button></li>
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {collections.map((c) => (
            <button key={c.id} onClick={() => edit({ ...c })} className="group overflow-hidden rounded-md border border-border bg-background text-left transition-colors hover:border-foreground">
              <div className="aspect-[4/3] overflow-hidden bg-surface"><img src={c.image} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" /></div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2"><p className="font-bold">{c.name}</p><StatusPill tone={c.visible ? "green" : "grey"}>{c.visible ? "Live" : "Hidden"}</StatusPill></div>
                <p className="mt-1 text-xs text-muted-foreground">{c.products} products · /{c.slug}</p>
              </div>
            </button>
          ))}
          <button onClick={() => edit(blank)} className="grid min-h-48 place-items-center rounded-md border-2 border-dashed border-border-strong text-sm font-semibold text-muted-foreground hover:border-foreground hover:text-foreground">
            <span className="grid place-items-center gap-2"><Plus className="size-5" /> New collection</span>
          </button>
        </div>
      )}

      <Drawer
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit ${editing.name}` : `New ${noun}`}
        description={editing?.parent ? `Inside ${editing.parent}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={() => { setEditing(null); toast(`${noun[0].toUpperCase()}${noun.slice(1)} saved`); }}>Save {noun}</Button>
          </>
        }
      >
        {editing && (
          <div key={editing.id ?? editing.parent ?? "new"} className="grid gap-5">
            <Field label="Cover photo" hint="Shown on the homepage tiles and the page header."><SingleImage initial={editing.image} aspect="aspect-[4/3]" hint="Landscape 4:3 works best" /></Field>
            <Input label="Name" defaultValue={editing.name} placeholder={isCat ? "e.g. Dresses" : "e.g. Festive Edit"} onChange={() => {}} />
            <Input label="URL slug" defaultValue={editing.slug || slugify(editing.name)} hint="Used in the page address" />
            {isCat && <Select label="Parent category" options={["None (top level)", ...categories.map((c) => c.name)]} defaultValue={editing.parent ?? "None (top level)"} />}
            <Textarea label="Description" rows={3} defaultValue={editing.description} placeholder="Optional intro shown at the top of the page." />
            <Toggle label="Visible in store" description="Hidden items stay in admin but not in the shop." checked={visible} onChange={setVisible} />
            {editing.id && <Button variant="secondary" className="text-danger" onClick={() => { setEditing(null); toast(`${noun[0].toUpperCase()}${noun.slice(1)} deleted`); }}>Delete {noun}</Button>}
          </div>
        )}
      </Drawer>
    </>
  );
}
