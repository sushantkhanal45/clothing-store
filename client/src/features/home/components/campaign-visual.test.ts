import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CampaignMedia } from "../models/homepage.model";
import { CampaignVisual } from "./campaign-visual";

const render = (media: CampaignMedia) => renderToStaticMarkup(createElement(CampaignVisual, { media, sizes: "(min-width: 1024px) 50vw, 100vw" }));

describe("campaign photos", () => {
  it("are resized when they're on this site", () => {
    const html = render({ alt: "Festive edit", desktopUrl: "/images/campaigns/festive-edit.jpg" });
    expect(html).toContain("/_next/image?url=%2Fimages%2Fcampaigns%2Ffestive-edit.jpg");
  });

  // The resizer refuses sites other than Cloudinary, so the live site showed these photos broken.
  it("are shown as they are when linked from another site", () => {
    const html = render({ alt: "Festive edit", desktopUrl: "https://images.example.com/festive.jpg" });
    expect(html).toContain('src="https://images.example.com/festive.jpg"');
    expect(html).not.toContain("/_next/image");
  });

  it("offer each crop from another site as it is, and each crop on this site in every width", () => {
    const html = render({ alt: "Festive edit", desktopUrl: "https://images.example.com/wide.jpg", mobileUrl: "/images/campaigns/tall.jpg" });
    expect(html).toContain('<source media="(min-width: 1024px)" srcSet="https://images.example.com/wide.jpg"');
    expect(html).toMatch(/<source srcSet="\/_next\/image\?url=%2Fimages%2Fcampaigns%2Ftall\.jpg&amp;w=\d+&amp;q=75 \d+w, /);
    // Without sizes on each <source>, the browser would pick the width for the whole screen.
    expect(html.match(/<source [^>]*sizes="\(min-width: 1024px\) 50vw, 100vw"/g)).toHaveLength(2);
  });
});
