"use client";

/* eslint-disable @next/next/no-img-element */
import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Drawer, Field, PageHeader, SingleImage, StatusPill, Toggle, useToast } from "@/components/admin/ui";
import { collections } from "../data/mock";

type Item = { id?: string; name: string; slug: string; products: number; visible: boolean; image?: string; description?: string };

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Collections (sample data until they're connected to the API): list + slide-over editor. */
export function CatalogGroups() {
  const toast = useToast();
  const noun = "collection";
  const [editing, setEditing] = useState<Item | null>(null);
  const [visible, setVisible] = useState(true);

  const edit = (item: Item) => {
    setEditing(item);
    setVisible(item.visible);
  };
  const blank: Item = { name: "", slug: "", products: 0, visible: true };

  return (
    <>
      <PageHeader
        title="Collections"
        description="Hand-picked groups of products for campaigns and seasons."
        actions={<Button onClick={() => edit(blank)}><Plus /> Add {noun}</Button>}
      />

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

      <Drawer
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit ${editing.name}` : `New ${noun}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={() => { setEditing(null); toast(`${noun[0].toUpperCase()}${noun.slice(1)} saved`); }}>Save {noun}</Button>
          </>
        }
      >
        {editing && (
          <div key={editing.id ?? "new"} className="grid gap-5">
            <Field label="Cover photo" hint="Shown on the homepage tiles and the page header."><SingleImage initial={editing.image} aspect="aspect-[4/3]" hint="Landscape 4:3 works best" /></Field>
            <Input label="Name" defaultValue={editing.name} placeholder="e.g. Festive Edit" onChange={() => {}} />
            <Input label="URL slug" defaultValue={editing.slug || slugify(editing.name)} hint="Used in the page address" />
            <Textarea label="Description" rows={3} defaultValue={editing.description} placeholder="Optional intro shown at the top of the page." />
            <Toggle label="Visible in store" description="Hidden items stay in admin but not in the shop." checked={visible} onChange={setVisible} />
            {editing.id && <Button variant="secondary" className="text-danger" onClick={() => { setEditing(null); toast(`${noun[0].toUpperCase()}${noun.slice(1)} deleted`); }}>Delete {noun}</Button>}
          </div>
        )}
      </Drawer>
    </>
  );
}
