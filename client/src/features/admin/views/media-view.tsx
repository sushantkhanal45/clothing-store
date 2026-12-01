"use client";

/* eslint-disable @next/next/no-img-element */
import { Copy, Search, Trash2, Upload } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, Drawer, EmptyState, PageHeader, Tabs, useToast } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { mediaFiles } from "../data/mock";

type MediaFile = (typeof mediaFiles)[number];

export function MediaView() {
  const toast = useToast();
  const inputId = useId();
  const [files, setFiles] = useState<MediaFile[]>(mediaFiles);
  const [folder, setFolder] = useState("All");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<MediaFile | null>(null);
  const [over, setOver] = useState(false);

  const add = (list: FileList) => {
    const added = Array.from(list).filter((f) => f.type.startsWith("image/")).map((f) => ({ name: f.name, url: URL.createObjectURL(f), folder: "Uploads", size: `${Math.round(f.size / 1024)} KB`, dims: "—" }));
    if (added.length) {
      setFiles((l) => [...added, ...l]);
      toast(`${added.length} image${added.length > 1 ? "s" : ""} uploaded`);
    }
  };
  const folders = ["All", ...new Set(files.map((f) => f.folder))];
  const shown = files.filter((f) => (folder === "All" || f.folder === folder) && f.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <PageHeader title="Media library" description="Every photo used in your store, in one place." actions={<label htmlFor={inputId} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xs bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"><Upload className="size-[1.125em]" /> Upload images</label>} />
      <input id={inputId} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => e.target.files && add(e.target.files)} />

      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}>
        <Tabs value={folder} onChange={setFolder} tabs={folders.map((f) => ({ id: f, label: f }))} />
        <Card bodyClassName="p-4" className={cn(over && "border-accent ring-2 ring-accent/20")}>
          <div className="relative mb-4 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search file name" className="h-10 w-full rounded-xs border border-border-strong pr-3 pl-10 text-sm focus:border-accent focus:outline-none" />
          </div>
          {shown.length === 0 ? <EmptyState title="No images" description="Drop images anywhere on this page to upload." /> : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {shown.map((f) => (
                <li key={f.url}>
                  <button onClick={() => setActive(f)} className="group block w-full text-left">
                    <div className="aspect-square overflow-hidden rounded-sm border border-border bg-surface"><img src={f.url} alt={f.name} className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" /></div>
                    <p className="mt-1.5 truncate text-xs font-semibold">{f.name}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Drawer open={Boolean(active)} onClose={() => setActive(null)} title="Image details" footer={
        <>
          <Button variant="secondary" className="text-danger" onClick={() => { setFiles((l) => l.filter((f) => f.url !== active?.url)); setActive(null); toast("Image deleted"); }}><Trash2 /> Delete</Button>
          <Button onClick={() => toast("Replace opens file picker")}><Upload /> Replace</Button>
        </>
      }>
        {active && (
          <div className="grid gap-5">
            <img src={active.url} alt={active.name} className="max-h-96 w-full rounded-md border border-border bg-surface object-contain" />
            <dl className="grid grid-cols-[6rem_1fr] gap-y-2.5 text-sm">
              <dt className="text-muted-foreground">File name</dt><dd className="font-semibold break-all">{active.name}</dd>
              <dt className="text-muted-foreground">Folder</dt><dd>{active.folder}</dd>
              <dt className="text-muted-foreground">Size</dt><dd>{active.size}</dd>
              <dt className="text-muted-foreground">Dimensions</dt><dd>{active.dims}</dd>
            </dl>
            <Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(active.url); toast("Link copied"); }}><Copy /> Copy image link</Button>
          </div>
        )}
      </Drawer>
    </>
  );
}
