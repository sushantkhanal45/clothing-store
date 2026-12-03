import { describe, expect, it } from "vitest";
import type { SearchItem } from "../models/search.model";
import { normaliseQuery, searchItems, SUGGESTION_LIMIT } from "./match";

const item = (name: string, keywords: string[] = [], categoryName = "Shirts"): SearchItem => ({
  id: name,
  slug: name,
  name,
  categoryName,
  sellingPrice: 1000,
  keywords,
  trending: false,
});

describe("normaliseQuery", () => {
  it("trims, lowercases and joins spaces, so one search has one address", () => {
    expect(normaliseQuery("  Black   Boots ")).toBe("black boots");
    expect(normaliseQuery("\tLinen\nShirt")).toBe("linen shirt");
    expect(normaliseQuery("   ")).toBe("");
  });

  it("stops at 80 characters", () => {
    expect(normaliseQuery("a".repeat(200))).toHaveLength(80);
    expect(normaliseQuery(`${"a".repeat(79)} b`)).toBe("a".repeat(79));
  });
});

describe("searchItems", () => {
  const items = [
    item("Oxford Shirt", ["white", "men shirts"]),
    item("Linen Shirt", ["black", "women shirts"]),
    item("Black Leather Boots", ["black"], "Boots"),
    item("Piqué Polo", ["navy"], "Polos"),
  ];

  it("needs every word, from the name, category or keywords, ignoring accents", () => {
    expect(searchItems(items, "black shirt").map((i) => i.name)).toEqual(["Linen Shirt"]);
    expect(searchItems(items, "pique").map((i) => i.name)).toEqual(["Piqué Polo"]);
    expect(searchItems(items, "boots leather").map((i) => i.name)).toEqual(["Black Leather Boots"]);
    expect(searchItems(items, "scarf")).toEqual([]);
  });

  it("puts names that start with the first word first", () => {
    expect(searchItems(items, "black").map((i) => i.name)).toEqual(["Black Leather Boots", "Linen Shirt"]);
  });

  it(`returns at most ${SUGGESTION_LIMIT}`, () => {
    const many = Array.from({ length: 20 }, (_, i) => item(`Tee ${i}`));
    expect(searchItems(many, "tee")).toHaveLength(SUGGESTION_LIMIT);
  });
});
