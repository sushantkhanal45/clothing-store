import { describe, expect, it } from "vitest";
import { isPhotoUrl, isSafeLink, linkSchema, optionalLinkSchema } from "./links.js";

describe("links the admin can set", () => {
  it("allow pages on this shop and web links", () => {
    for (const link of [
      "/shop",
      "/categories/women?sort=new",
      "/collections/festive#top",
      "https://instagram.com/yourshop",
      "http://example.com/page",
    ]) {
      expect(isSafeLink(link), link).toBe(true);
    }
  });

  it("turn down links that run code or lead somewhere unexpected", () => {
    for (const link of [
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "java\tscript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example",
      "shop",
      "https://",
    ]) {
      expect(isSafeLink(link), JSON.stringify(link)).toBe(false);
    }
  });

  it("trim spaces, and allow empty only where a link is optional", () => {
    expect(linkSchema.parse("  /shop  ")).toBe("/shop");
    expect(linkSchema.safeParse("").success).toBe(false);
    expect(optionalLinkSchema.parse("")).toBe("");
    expect(optionalLinkSchema.safeParse(" javascript:alert(1)").success).toBe(false);
  });
});

describe("photo links the admin can set", () => {
  it("allow full https:// links and photos on this site", () => {
    for (const link of [
      "https://res.cloudinary.com/demo/image/upload/v1/hero.jpg",
      "https://images.example.com/photo-1?w=1600",
      "/images/campaigns/hero-desktop.jpg",
    ]) {
      expect(isPhotoUrl(link), link).toBe(true);
    }
  });

  it("turn down anything else", () => {
    for (const link of [
      "",
      "http://example.com/hero.jpg",
      "example.com/hero.jpg",
      "/campaigns/hero.jpg",
      "/images/../hero.jpg",
      "//example.com/hero.jpg",
      "javascript:alert(1)",
    ]) {
      expect(isPhotoUrl(link), link).toBe(false);
    }
  });
});
