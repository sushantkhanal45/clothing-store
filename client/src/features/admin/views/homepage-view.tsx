
"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";
import type { HomepageConfiguration } from "@clothing-store/shared";

import { Button } from "@/components/ui/button";
import {
  Card,
  PageHeader,
  Tabs,
  Toggle,
  useToast,
} from "@/components/admin/ui";

import { useAdminHomepage } from "../hooks/use-admin-homepage";
import { useAdminSettings } from "../hooks/use-admin-settings";
import { AdminApiError } from "../services/admin-api";
import { HeroEditor } from "../components/homepage/hero-editor";
import { CampaignBannerEditor } from "../components/homepage/campaign-banner-editor";
import { CategoryTilesEditor, type CategoryTilesSection } from "../components/homepage/category-tiles-editor";
import { AnnouncementBarManager } from "../components/homepage/announcement-bar-manager";

type HomepageSection = HomepageConfiguration["sections"][number];

type HeroSection = Extract<HomepageSection, { type: "hero" }>;

type CampaignBannerSection = Extract<
  HomepageSection,
  { type: "campaign-banner" }
>;

type Tab = "hero" | "categories" | "banners" | "sections" | "announcements";

function getSectionName(section: HomepageSection): string {
  switch (section.type) {
    case "hero":
      return "Hero banner";

    case "category-tiles":
      return "Category tiles";

    case "product-rail":
    case "featured-collection":
    case "campaign-banner":
    case "offer-carousel":
      return typeof section.heading === "string"
        ? section.heading
        : "Untitled section";

    case "shop-the-look":
      return "Shop the look";

    case "instagram":
      return "Instagram gallery";

    case "brand-story":
      return "Brand story";
  }
}

export function HomepageView() {
  const toast = useToast();

  const { load, setConfiguration, publish, reload } = useAdminHomepage();
  const settingsLoad = useAdminSettings();

  const [tab, setTab] = useState<Tab>("sections");
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  const campaignBanners =
    load.status === "ready"
      ? load.configuration.sections.filter(
          (section): section is CampaignBannerSection =>
            section.type === "campaign-banner",
        )
      : [];

  function moveSection(index: number, direction: -1 | 1) {
    if (load.status !== "ready") return;

    const sections = [...load.configuration.sections];
    const target = index + direction;

    if (target < 0 || target >= sections.length) return;

    [sections[index], sections[target]] = [
      sections[target],
      sections[index],
    ];

    setConfiguration({
      ...load.configuration,
      sections,
    });
  }

  function toggleSection(index: number, enabled: boolean) {
    if (load.status !== "ready") return;

    const sections = load.configuration.sections.map((section, i) =>
      i === index ? { ...section, enabled } : section,
    ) as HomepageConfiguration["sections"];

    setConfiguration({
      ...load.configuration,
      sections,
    });
  }

  function updateHero(updatedHero: HeroSection) {
    if (load.status !== "ready") return;

    const sections = load.configuration.sections.map((section) =>
      section.type === "hero" ? updatedHero : section,
    ) as HomepageConfiguration["sections"];

    setConfiguration({
      ...load.configuration,
      sections,
    });
  }

  /** Replaces the section with the same id. */
  function replaceSection(updated: HomepageSection) {
    if (load.status !== "ready") return;

    setConfiguration({
      ...load.configuration,
      sections: load.configuration.sections.map((section) =>
        section.id === updated.id ? updated : section,
      ) as HomepageConfiguration["sections"],
    });
  }

  function updateCampaignBanner(updatedBanner: CampaignBannerSection) {
    if (load.status !== "ready") return;

    const sections = load.configuration.sections.map((section) =>
      section.id === updatedBanner.id ? updatedBanner : section,
    ) as HomepageConfiguration["sections"];

    setConfiguration({
      ...load.configuration,
      sections,
    });
  }

  async function handlePublish() {
    setPublishing(true);
    setPublishError(null);

    try {
      await publish();
      toast("Homepage published successfully");
    } catch (error) {
      // A field the server turned down (such as a link it won't allow): say which rule, not just "Invalid request".
      const fieldMessage =
        error instanceof AdminApiError ? error.details[0]?.message : undefined;
      const message =
        fieldMessage ??
        (error instanceof Error
          ? error.message
          : "Couldn't publish the homepage.");

      setPublishError(message);
    } finally {
      setPublishing(false);
    }
  }

  const tabs = [
    { id: "hero", label: "Hero banner" },
    { id: "categories", label: "Shop by category" },
    { id: "banners", label: "Campaign banners" },
    { id: "sections", label: "Section order" },
    { id: "announcements", label: "Announcement bar" },
  ];

  return (
    <>
      <PageHeader
        title="Homepage"
        description="Manage your storefront homepage sections and their visibility."
        actions={
          <Button
            onClick={() => void handlePublish()}
            disabled={load.status !== "ready" || publishing}
          >
            {publishing ? "Publishing..." : "Publish changes"}
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={(value) => setTab(value as Tab)}
        tabs={tabs}
      />

      {load.status === "loading" && (
        <div className="grid max-w-3xl gap-4" aria-busy="true">
          <div className="h-12 animate-pulse rounded-md bg-surface" />
          <div className="h-64 animate-pulse rounded-md bg-surface" />
        </div>
      )}

      {load.status === "error" && (
        <Card className="max-w-3xl">
          <p role="alert" className="text-sm text-danger">
            {load.message}
          </p>

          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={reload}
          >
            Try again
          </Button>
        </Card>
      )}

      {load.status === "ready" && (
        <>
          {load.isPublished ? (
            <p className="mb-4 text-xs text-muted-foreground">
              {load.updatedBy
                ? `Last published by ${load.updatedBy}`
                : "Published homepage configuration"}

              {load.updatedAt
                ? ` · ${new Date(load.updatedAt).toLocaleString()}`
                : ""}
            </p>
          ) : (
            <p className="mb-4 rounded-sm border border-border bg-background px-4 py-3 text-sm text-muted-foreground">
              No homepage has been published yet. You&apos;re editing the existing
              default configuration. Publish your changes to save it.
            </p>
          )}

          {publishError && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-danger/30 bg-danger/5 px-4 py-3 text-sm"
            >
              <p className="text-danger">{publishError}</p>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handlePublish()}
                disabled={publishing}
              >
                Retry publishing
              </Button>
            </div>
          )}

          {tab === "hero" &&
            (() => {
              const hero = load.configuration.sections.find(
                (section): section is HeroSection =>
                  section.type === "hero",
              );

              if (!hero) {
                return (
                  <Card title="Hero banner">
                    <p className="text-sm text-muted-foreground">
                      No hero section exists in this homepage configuration.
                    </p>
                  </Card>
                );
              }

              return (
                <HeroEditor
                  hero={hero}
                  onChange={updateHero}
                />
              );
            })()}

          {tab === "categories" &&
            (() => {
              const tiles = load.configuration.sections.find(
                (section): section is CategoryTilesSection =>
                  section.type === "category-tiles",
              );

              return tiles ? (
                <CategoryTilesEditor section={tiles} onChange={replaceSection} />
              ) : (
                <Card title="Shop by category">
                  <p className="text-sm text-muted-foreground">
                    This homepage has no Shop by category section.
                  </p>
                </Card>
              );
            })()}

          {tab === "banners" && (
            <div className="grid max-w-4xl gap-6">
              {campaignBanners.length > 0 ? (
                campaignBanners.map((banner, index) => (
                  <div key={banner.id} className="grid gap-3">
                    <p className="text-sm font-semibold text-muted-foreground">
                      Campaign banner {index + 1}
                    </p>

                    <CampaignBannerEditor
                      banner={banner}
                      onChange={updateCampaignBanner}
                    />
                  </div>
                ))
              ) : (
                <Card title="Campaign banners">
                  <p className="text-sm text-muted-foreground">
                    No campaign banner sections exist in this homepage
                    configuration. Add a campaign banner section before
                    editing one here.
                  </p>
                </Card>
              )}
            </div>
          )}

          {tab === "sections" && (
            <Card
              title="Homepage sections"
              description="Turn sections on or off and change their display order."
              bodyClassName="p-0"
            >
              <ul>
                {load.configuration.sections.map((section, index) => {
                  const name = getSectionName(section);

                  return (
                    <li
                      key={section.id}
                      className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3 last:border-0"
                    >
                      <span className="w-5 text-xs font-bold text-subtle-foreground">
                        {index + 1}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold">{name}</p>
                        <p className="text-xs text-muted-foreground">
                          {section.type}
                        </p>
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-9"
                        aria-label={`Move ${name} up`}
                        disabled={index === 0}
                        onClick={() => moveSection(index, -1)}
                      >
                        <ArrowUp />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-9"
                        aria-label={`Move ${name} down`}
                        disabled={
                          index === load.configuration.sections.length - 1
                        }
                        onClick={() => moveSection(index, 1)}
                      >
                        <ArrowDown />
                      </Button>

                      <Toggle
                        label={`Show ${name}`}
                        checked={section.enabled}
                        onChange={(enabled) =>
                          toggleSection(index, enabled)
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          {tab === "announcements" && (
            settingsLoad.load.status === "ready" ? (
              <AnnouncementBarManager
                settings={settingsLoad.load.settings}
                onSettingsChange={settingsLoad.setSettings}
              />
            ) : settingsLoad.load.status === "loading" ? (
              <div className="grid max-w-4xl gap-4" aria-busy="true">
                <div className="h-12 animate-pulse rounded-md bg-surface" />
                <div className="h-64 animate-pulse rounded-md bg-surface" />
              </div>
            ) : (
              <Card title="Announcement bar">
                <p role="alert" className="text-sm text-danger">
                  {settingsLoad.load.message}
                </p>

                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  onClick={settingsLoad.reload}
                >
                  Try again
                </Button>
              </Card>
            )
          )}
        </>
      )}
    </>
  );
}
