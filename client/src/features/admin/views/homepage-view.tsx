"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, Field, PageHeader, SingleImage, Tabs, Toggle, useToast } from "@/components/admin/ui";

const BANNERS = [
  { id: "festive", title: "Festive edit", link: "/collections/festive", image: "/images/campaigns/festive-edit.jpg", aspect: "aspect-[4/5]", hint: "Portrait 4:5 (1000 × 1250)" },
  { id: "winter", title: "Winter sale", link: "/collections/winter", image: "/images/campaigns/winter-sale.jpg", aspect: "aspect-[4/3]", hint: "Landscape 4:3 (1200 × 900)" },
  { id: "look", title: "Shop the look", link: "/shop", image: "/images/campaigns/shop-the-look.jpg", aspect: "aspect-[4/5]", hint: "Portrait 4:5 (1000 × 1250)" },
];

export function HomepageView() {
  const toast = useToast();
  const [tab, setTab] = useState<"hero" | "banners" | "sections" | "announcements">("hero");
  const [sections, setSections] = useState<[string, boolean][]>([
    ["Hero banner", true], ["Category tiles", true], ["New arrivals", true], ["Festive collection", true], ["Best sellers", true], ["Shop the look", true], ["Instagram gallery", false], ["Brand story", true],
  ]);
  const [messages, setMessages] = useState([
    "Free delivery inside Kathmandu Valley on orders over Rs. 3,000",
    "Cash on delivery available across Nepal",
    "Order on WhatsApp: we reply within minutes",
  ]);

  const move = (i: number, dir: -1 | 1) =>
    setSections((l) => {
      const j = i + dir;
      if (j < 0 || j >= l.length) return l;
      const next = [...l];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <>
      <PageHeader title="Homepage" description="Change banners, reorder sections and edit the announcement bar." actions={<Button onClick={() => toast("Homepage published")}>Publish changes</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "hero", label: "Hero banner" }, { id: "banners", label: "Campaign banners" }, { id: "sections", label: "Section order" }, { id: "announcements", label: "Announcement bar" }]} />

      {tab === "hero" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Desktop image" description="Landscape 4:3 (1600 × 1200)"><SingleImage initial="/images/campaigns/hero-desktop.jpg" aspect="aspect-[4/3]" /></Card>
          <Card title="Mobile image" description="Portrait 4:5 (1080 × 1350)"><SingleImage initial="/images/campaigns/hero-mobile.jpg" aspect="aspect-[4/5]" className="max-w-xs" /></Card>
          <Card title="Text & button" className="lg:col-span-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Small heading" defaultValue="New season" />
              <Input label="Headline" defaultValue="Everyday fashion, made for Kathmandu." />
              <Input label="Button text" defaultValue="Shop new arrivals" />
              <Input label="Button link" defaultValue="/collections/new-arrivals" />
            </div>
          </Card>
        </div>
      )}

      {tab === "banners" && (
        <div className="grid gap-6 md:grid-cols-3">
          {BANNERS.map((b) => (
            <Card key={b.id} title={b.title}>
              <div className="grid gap-4">
                <SingleImage initial={b.image} aspect={b.aspect} hint={b.hint} />
                <Input label="Title" defaultValue={b.title} />
                <Input label="Link" defaultValue={b.link} />
                <Toggle label="Show on homepage" checked onChange={() => toast("Updated")} />
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "sections" && (
        <Card title="Homepage sections" description="Turn sections on or off and change their order." bodyClassName="p-0">
          <ul>
            {sections.map(([name, on], i) => (
              <li key={name} className="flex items-center gap-3 border-b border-border px-5 py-3 last:border-0">
                <span className="w-5 text-xs font-bold text-subtle-foreground">{i + 1}</span>
                <span className="flex-1 text-sm font-bold">{name}</span>
                <Button variant="ghost" size="icon" className="size-9" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                <Button variant="ghost" size="icon" className="size-9" aria-label={`Move ${name} down`} disabled={i === sections.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                <Toggle label={`Show ${name}`} checked={on} onChange={(v) => setSections((l) => l.map((s, j) => (j === i ? [s[0], v] : s)))} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {tab === "announcements" && (
        <Card title="Announcement bar" description="Messages rotate at the very top of the shop.">
          <Field label="Messages">
            <div className="grid gap-2">
              {messages.map((m, i) => (
                <div key={i} className="flex gap-2">
                  <input value={m} onChange={(e) => setMessages((l) => l.map((x, j) => (j === i ? e.target.value : x)))} className="h-10 flex-1 rounded-xs border border-border-strong px-3 text-sm focus:border-accent focus:outline-none" />
                  <Button variant="ghost" size="icon" className="size-10" aria-label="Remove message" onClick={() => setMessages((l) => l.filter((_, j) => j !== i))}><X /></Button>
                </div>
              ))}
              <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setMessages((l) => [...l, ""])}><Plus /> Add message</Button>
            </div>
          </Field>
        </Card>
      )}
    </>
  );
}
