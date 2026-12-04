
"use client";

import type { HomepageConfiguration } from "@clothing-store/shared";

import { Card, Toggle } from "@/components/admin/ui";

type CampaignBannerSection = Extract<
  HomepageConfiguration["sections"][number],
  { type: "campaign-banner" }
>;

type Props = {
  banner: CampaignBannerSection;
  onChange: (banner: CampaignBannerSection) => void;
};

export function CampaignBannerEditor({ banner, onChange }: Props) {
  function updateMedia(
    changes: Partial<CampaignBannerSection["media"]>,
  ) {
    onChange({
      ...banner,
      media: {
        ...banner.media,
        ...changes,
      },
    });
  }

  return (
    <div className="grid max-w-4xl gap-5">
      <Card
        title="Campaign banner settings"
        description="Manage the visibility and appearance of this homepage campaign banner."
      >
        <div className="grid gap-4">
          <Toggle
            label="Show campaign banner"
            checked={banner.enabled}
            onChange={(enabled) => onChange({ ...banner, enabled })}
          />

          <label className="grid gap-1.5">
            <span className="text-sm font-medium">Visual tone</span>
            <select
              className="h-10 rounded-md border border-border bg-background px-3 text-sm"
              value={banner.tone}
              onChange={(event) =>
                onChange({
                  ...banner,
                  tone: event.target.value as CampaignBannerSection["tone"],
                })
              }
            >
              <option value="editorial">Editorial</option>
              <option value="inverse">Inverse</option>
            </select>
          </label>
        </div>
      </Card>

      <Card
        title="Campaign content"
        description="Edit the text displayed alongside your campaign image."
      >
        <div className="grid gap-4">
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">Eyebrow</span>
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm"
              value={banner.eyebrow}
              maxLength={500}
              onChange={(event) =>
                onChange({ ...banner, eyebrow: event.target.value })
              }
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-sm font-medium">Heading</span>
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm"
              value={banner.heading}
              maxLength={500}
              onChange={(event) =>
                onChange({ ...banner, heading: event.target.value })
              }
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-sm font-medium">Description</span>
            <textarea
              rows={4}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm"
              value={banner.body}
              maxLength={500}
              onChange={(event) =>
                onChange({ ...banner, body: event.target.value })
              }
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-sm font-medium">Small label</span>
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm"
              value={banner.label ?? ""}
              maxLength={500}
              placeholder="Optional campaign label"
              onChange={(event) =>
                onChange({
                  ...banner,
                  label: event.target.value || undefined,
                })
              }
            />
          </label>
        </div>
      </Card>

      <Card title="Call to action">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">Button label</span>
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm"
              value={banner.cta.label}
              maxLength={500}
              onChange={(event) =>
                onChange({
                  ...banner,
                  cta: { ...banner.cta, label: event.target.value },
                })
              }
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-sm font-medium">Button link</span>
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm"
              value={banner.cta.href}
              maxLength={2048}
              onChange={(event) =>
                onChange({
                  ...banner,
                  cta: { ...banner.cta, href: event.target.value },
                })
              }
            />
          </label>
        </div>
      </Card>

      <Card
        title="Campaign image"
        description="Use separate image URLs for desktop and mobile layouts."
      >
        <div className="grid gap-4">
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">Desktop image URL</span>
            <input
              type="url"
              className="h-10 rounded-md border border-border bg-background px-3 text-sm"
              value={banner.media.desktopUrl ?? ""}
              placeholder="https://example.com/campaign-desktop.jpg"
              maxLength={2048}
              onChange={(event) =>
                updateMedia({
                  desktopUrl: event.target.value || undefined,
                })
              }
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-sm font-medium">Mobile image URL</span>
            <input
              type="url"
              className="h-10 rounded-md border border-border bg-background px-3 text-sm"
              value={banner.media.mobileUrl ?? ""}
              placeholder="https://example.com/campaign-mobile.jpg"
              maxLength={2048}
              onChange={(event) =>
                updateMedia({
                  mobileUrl: event.target.value || undefined,
                })
              }
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-sm font-medium">Image alt text</span>
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm"
              value={banner.media.alt}
              maxLength={500}
              onChange={(event) =>
                updateMedia({ alt: event.target.value })
              }
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-sm font-medium">Image focus</span>
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm"
              value={banner.media.focus ?? ""}
              placeholder="Optional image focal point"
              maxLength={100}
              onChange={(event) =>
                updateMedia({
                  focus: event.target.value || undefined,
                })
              }
            />
          </label>
        </div>
      </Card>
    </div>
  );
}
