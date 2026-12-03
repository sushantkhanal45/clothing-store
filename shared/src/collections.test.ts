import { describe, expect, it } from "vitest";
import { collectionInputSchema, collectionTagsOf, DEFAULT_COLLECTIONS, newCollectionSlug } from "./collections.js";

describe("collection slugs", () => {
  it("come from the title and never reuse a taken one", () => {
    expect(newCollectionSlug("Dashain & Tihar 2026!", new Set())).toBe("dashain-tihar-2026");
    expect(newCollectionSlug("Sale", new Set(["sale", "sale-2"]))).toBe("sale-3");
    expect(newCollectionSlug("Owner's Picks", new Set())).toBe("owners-picks");
  });

  it("have a fallback for titles without Latin letters", () => {
    expect(newCollectionSlug("दशैं", new Set())).toBe("collection");
    expect(newCollectionSlug("दशैं", new Set(["collection"]))).toBe("collection-2");
  });
});

describe("DEFAULT_COLLECTIONS", () => {
  it("include every slug the shop's menu and home page link to, each once", () => {
    const slugs = DEFAULT_COLLECTIONS.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const linked of ["new-arrivals", "best-sellers", "trending", "sale", "festive", "winter"]) expect(slugs).toContain(linked);
  });

  it("pass the admin's own checks", () => {
    for (const c of DEFAULT_COLLECTIONS) expect(collectionInputSchema.safeParse(c).success).toBe(true);
  });

  it("offer their tags to the product form", () => {
    expect(collectionTagsOf(DEFAULT_COLLECTIONS).map((t) => t.tag)).toEqual(["festive", "winter"]);
  });
});

describe("collection input", () => {
  it("lowercases a tag so it matches products' tags", () => {
    const parsed = collectionInputSchema.parse({ title: "Monsoon", source: { kind: "tag", tag: " Monsoon " } });
    expect(parsed.source).toEqual({ kind: "tag", tag: "monsoon" });
    expect(parsed).toMatchObject({ description: "", visible: true });
  });

  it("refuses a product picked twice, and unknown flags", () => {
    expect(collectionInputSchema.safeParse({ title: "Picks", source: { kind: "manual", productSlugs: ["a", "a"] } }).success).toBe(false);
    expect(collectionInputSchema.safeParse({ title: "Picks", source: { kind: "flag", flag: "cheap" } }).success).toBe(false);
  });
});
