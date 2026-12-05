import { describe, expect, it } from "vitest";
import { resizable } from "./images";

describe("resizable", () => {
  it("is true for photos on this site and on Cloudinary", () => {
    expect(resizable("/images/campaigns/hero-desktop.jpg")).toBe(true);
    expect(resizable("https://res.cloudinary.com/demo/image/upload/v1/hero.jpg")).toBe(true);
  });

  it("is false for photos from other sites, which are shown as they are", () => {
    for (const url of [
      "https://images.unsplash.com/photo-1.jpg",
      "http://res.cloudinary.com/demo/image/upload/hero.jpg",
      "https://res.cloudinary.com.example.com/hero.jpg",
      "//res.cloudinary.com/demo/hero.jpg",
      "/\\other.site/hero.jpg",
      "hero.jpg",
    ]) {
      expect(resizable(url), url).toBe(false);
    }
  });

  it("is false for links with a query string, which the resizer refuses", () => {
    expect(resizable("/images/campaigns/hero.jpg?v=2")).toBe(false);
    expect(resizable("https://res.cloudinary.com/demo/image/upload/hero.jpg?v=2")).toBe(false);
  });
});
