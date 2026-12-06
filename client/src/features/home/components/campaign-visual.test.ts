import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CampaignMedia } from "../models/homepage.model";
import { CampaignVisual } from "./campaign-visual";

// The build gives next/image this site's loader (next.config.ts, loaderFile); tests do the same here.
vi.mock("next/image", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/image")>();
  const { default: loader } = await import("@/lib/image-loader");
  return {
    ...actual,
    default: (props: ComponentProps<typeof actual.default>) => createElement(actual.default, { loader, ...props }),
    getImageProps: (props: Parameters<typeof actual.getImageProps>[0]) => actual.getImageProps({ loader, ...props }),
  };
});

const render = (media: CampaignMedia) => renderToStaticMarkup(createElement(CampaignVisual, { media, sizes: "(min-width: 1024px) 50vw, 100vw" }));
const WIDE = "https://images.unsplash.com/photo-1?w=1600&h=900&fit=crop";

describe("campaign photos", () => {
  // Vercel doesn't run Next's resizer for this site: /_next/image showed every photo broken.
  it("are shown as they are when they're the shop's own files", () => {
    const html = render({ alt: "Festive edit", desktopUrl: "/images/campaigns/festive-edit.jpg" });
    expect(html).toContain('src="/images/campaigns/festive-edit.jpg"');
    expect(html).not.toContain("srcSet");
    expect(html).not.toContain("/_next/image");
  });

  it("are shown as they are when linked from a site that can't resize them", () => {
    const html = render({ alt: "Festive edit", desktopUrl: "https://images.example.com/festive.jpg" });
    expect(html).toContain('src="https://images.example.com/festive.jpg"');
    expect(html).not.toContain("srcSet");
  });

  it("are offered in every width, in their own shape, when they're on Unsplash", () => {
    const html = render({ alt: "Festive edit", desktopUrl: WIDE });
    expect(html).toMatch(/srcSet="[^"]*https:\/\/images\.unsplash\.com\/photo-1\?w=640&amp;h=360&amp;fit=crop&amp;auto=format&amp;q=75 640w, /);
    expect(html).not.toContain("/_next/image");
  });

  it("offer each crop in the widths it can have, with the photo's sizes on each <source>", () => {
    const html = render({ alt: "Festive edit", desktopUrl: WIDE, mobileUrl: "/images/campaigns/tall.jpg" });
    expect(html).toMatch(/<source media="\(min-width: 1024px\)" srcSet="[^"]*https:\/\/images\.unsplash\.com\/photo-1\?w=640&amp;h=360[^"]* 640w, /);
    expect(html).toContain('<source srcSet="/images/campaigns/tall.jpg"');
    // Without sizes on each <source>, the browser would pick the width for the whole screen.
    expect(html.match(/<source [^>]*sizes="\(min-width: 1024px\) 50vw, 100vw"/g)).toHaveLength(2);
  });
});
