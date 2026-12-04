"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, Save, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  Field,
  PageHeader,
  SingleImage,
  Tabs,
  Toggle,
  useToast,
} from "@/components/admin/ui";

type Tab = "hero" | "banners" | "sections" | "announcements";

type Campaign = {
  id: string;
  title: string;
  link: string;
  image: string;
  enabled: boolean;
};

const initialBanners: Campaign[] = [
  {
    id: "festive",
    title: "Festive edit",
    link: "/collections/festive",
    image: "/images/campaigns/festive-edit.jpg",
    enabled: true,
  },
  {
    id: "winter",
    title: "Winter sale",
    link: "/collections/winter",
    image: "/images/campaigns/winter-sale.jpg",
    enabled: true,
  },
  {
    id: "look",
    title: "Shop the look",
    link: "/shop",
    image: "/images/campaigns/shop-the-look.jpg",
    enabled: true,
  },
];

const initialSections = [
  ["Hero banner", true],
  ["Category tiles", true],
  ["New arrivals", true],
  ["Festive collection", true],
  ["Best sellers", true],
  ["Shop the look", true],
  ["Instagram gallery", false],
  ["Brand story", true],
] as [string, boolean][];

export function HomepageView() {
  const toast = useToast();

  const [tab, setTab] = useState<Tab>("hero");

  const [hero, setHero] = useState({
    smallHeading: "New season",
    headline: "Everyday fashion, made for Kathmandu.",
    buttonText: "Shop new arrivals",
    buttonLink: "/collections/new-arrivals",
  });

  const [banners, setBanners] = useState(initialBanners);
  const [sections, setSections] = useState(initialSections);
  const [messages, setMessages] = useState([
    "Free delivery inside Kathmandu Valley on orders over Rs. 3,000",
    "Cash on delivery available across Nepal",
    "Order on WhatsApp: we reply within minutes",
  ]);

  const updateHero = (key: keyof typeof hero, value: string) => {
    setHero((current) => ({ ...current, [key]: value }));
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    setSections((current) => {
      const next = [...current];
      const target = index + direction;

      if (target < 0 || target >= next.length) return current;

      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const updateBanner = (
    id: string,
    key: keyof Campaign,
    value: string | boolean,
  ) => {
    setBanners((current) =>
      current.map((banner) =>
        banner.id === id ? { ...banner, [key]: value } : banner,
      ),
    );
  };

  const addBanner = () => {
    setBanners((current) => [
      ...current,
      {
        id: `banner-${Date.now()}`,
        title: "New campaign",
        link: "/shop",
        image: "",
        enabled: true,
      },
    ]);
  };

  const saveDraft = () => {
    toast("Draft is ready. Backend publishing is not connected yet.");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Homepage"
        description="Manage your storefront banners, sections and announcements."
        actions={
          <Button onClick={saveDraft}>
            <Save className="size-4" />
            Save draft
          </Button>
        }
      />

      <div className="flex items-center justify-between gap-3">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "hero", label: "Hero banner" },
            { id: "banners", label: "Campaign banners" },
            { id: "sections", label: "Section order" },
            { id: "announcements", label: "Announcement bar" },
          ]}
        />
      </div>

      <div className="rounded-md border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm">
        <strong>Preview mode:</strong> Changes are currently held in frontend
        state only. They will not update the live storefront until backend
        integration is completed.
      </div>

      {/* HERO */}
      {tab === "hero" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card
            title="Desktop hero image"
            description="Recommended landscape image, 1600 × 1200."
          >
            <SingleImage
              initial="/images/campaigns/hero-desktop.jpg"
              aspect="aspect-[4/3]"
            />
          </Card>

          <Card
            title="Mobile hero image"
            description="Recommended portrait image, 1080 × 1350."
          >
            <SingleImage
              initial="/images/campaigns/hero-mobile.jpg"
              aspect="aspect-[4/5]"
              className="max-w-xs"
            />
          </Card>

          <Card
            title="Hero content"
            description="Edit the main message displayed on your storefront."
            className="lg:col-span-2"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Small heading"
                value={hero.smallHeading}
                onChange={(e) => updateHero("smallHeading", e.target.value)}
              />

              <Input
                label="Main headline"
                value={hero.headline}
                onChange={(e) => updateHero("headline", e.target.value)}
              />

              <Input
                label="Button text"
                value={hero.buttonText}
                onChange={(e) => updateHero("buttonText", e.target.value)}
              />

              <Input
                label="Button destination"
                value={hero.buttonLink}
                onChange={(e) => updateHero("buttonLink", e.target.value)}
              />
            </div>

            <div className="mt-5 rounded-md border border-border bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Content preview
              </p>
              <p className="mt-3 text-sm font-semibold">{hero.smallHeading}</p>
              <h2 className="mt-2 text-2xl font-bold">{hero.headline}</h2>
              <Button className="mt-4" disabled>
                {hero.buttonText}
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                Destination: {hero.buttonLink}
              </p>
            </div>
          </Card>
        </div>
      )}

      {/* CAMPAIGN BANNERS */}
      {tab === "banners" && (
        <div className="space-y-5">
          <div className="flex justify-end">
            <Button onClick={addBanner}>
              <Plus className="size-4" />
              Add campaign
            </Button>
          </div>

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {banners.map((banner) => (
              <Card key={banner.id} title={banner.title}>
                <div className="space-y-4">
                  <SingleImage
                    initial={banner.image || undefined}
                    aspect="aspect-[4/3]"
                  />

                  <Input
                    label="Campaign title"
                    value={banner.title}
                    onChange={(e) =>
                      updateBanner(banner.id, "title", e.target.value)
                    }
                  />

                  <Input
                    label="Destination link"
                    value={banner.link}
                    onChange={(e) =>
                      updateBanner(banner.id, "link", e.target.value)
                    }
                  />

                  <div className="flex items-center justify-between">
                    <Toggle
                      label="Show on homepage"
                      checked={banner.enabled}
                      onChange={(value) =>
                        updateBanner(banner.id, "enabled", value)
                      }
                    />

                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete campaign"
                      onClick={() =>
                        setBanners((current) =>
                          current.filter((item) => item.id !== banner.id),
                        )
                      }
                    >
                      <Trash2 className="size-4 text-danger" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* HOMEPAGE SECTIONS */}
      {tab === "sections" && (
        <Card
          title="Homepage sections"
          description="Change the order and visibility of storefront sections."
          bodyClassName="p-0"
        >
          <ul>
            {sections.map(([name, enabled], index) => (
              <li
                key={name}
                className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-4 last:border-0 sm:px-5"
              >
                <span className="w-6 text-xs font-bold text-muted-foreground">
                  {index + 1}
                </span>

                <span className="min-w-0 flex-1 text-sm font-semibold">
                  {name}
                </span>

                <Button
                  variant="ghost"
                  size="icon"
                  disabled={index === 0}
                  aria-label={`Move ${name} up`}
                  onClick={() => moveSection(index, -1)}
                >
                  <ArrowUp className="size-4" />
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  disabled={index === sections.length - 1}
                  aria-label={`Move ${name} down`}
                  onClick={() => moveSection(index, 1)}
                >
                  <ArrowDown className="size-4" />
                </Button>

                <Toggle
                  label={`Show ${name}`}
                  checked={enabled}
                  onChange={(value) =>
                    setSections((current) =>
                      current.map((section, i) =>
                        i === index ? [section[0], value] : section,
                      ),
                    )
                  }
                />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* ANNOUNCEMENTS */}
      {tab === "announcements" && (
        <Card
          title="Announcement bar"
          description="Manage the messages displayed at the top of your storefront."
        >
          <Field label="Announcement messages">
            <div className="space-y-3">
              {messages.map((message, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    value={message}
                    onChange={(e) =>
                      setMessages((current) =>
                        current.map((item, i) =>
                          i === index ? e.target.value : item,
                        ),
                      )
                    }
                    placeholder="Enter announcement message"
                    className="h-11 min-w-0 flex-1 rounded-xs border border-border-strong bg-background px-3 text-sm focus:border-accent focus:outline-none"
                  />

                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove announcement"
                    onClick={() =>
                      setMessages((current) =>
                        current.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              ))}

              <Button
                variant="secondary"
                onClick={() => setMessages((current) => [...current, ""])}
              >
                <Plus className="size-4" />
                Add announcement
              </Button>
            </div>
          </Field>
        </Card>
      )}
    </div>
  );
}
