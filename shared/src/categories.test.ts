import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES, departmentSlugOf, newCategorySlug, productCategoriesOf } from "./categories.js";

describe("category slugs", () => {
  it("start a category's slug with its department's, and keep hyphens out of departments", () => {
    expect(newCategorySlug("Sarees & Lehengas", "women", new Set())).toBe("women-sarees-lehengas");
    expect(newCategorySlug("Home & Living", null, new Set())).toBe("homeliving");
    expect(departmentSlugOf(newCategorySlug("Sarees", "homeliving", new Set()))).toBe("homeliving");
  });

  it("never reuse a slug that's taken", () => {
    expect(newCategorySlug("Tops", "women", new Set(["women-tops", "women-tops-2"]))).toBe("women-tops-3");
    expect(newCategorySlug("Kids", null, new Set(["kids"]))).toBe("kids2");
  });

  it("have a fallback for names without Latin letters", () => {
    expect(newCategorySlug("साडी", "women", new Set())).toBe("women-category");
    expect(newCategorySlug("साडी", null, new Set())).toBe("department");
  });
});

describe("DEFAULT_CATEGORIES", () => {
  it("follow the slug rules, with no slug used twice", () => {
    const slugs = DEFAULT_CATEGORIES.flatMap((d) => [d.slug, ...d.children.map((c) => c.slug)]);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const d of DEFAULT_CATEGORIES) {
      expect(d.slug).not.toContain("-");
      for (const c of d.children) expect(departmentSlugOf(c.slug)).toBe(d.slug);
    }
  });

  it("list every category a product can go in, with its department", () => {
    const options = productCategoriesOf(DEFAULT_CATEGORIES);
    expect(options).toContainEqual({ slug: "men-shirts", name: "Shirts", department: "Men", visible: true });
    expect(options).toHaveLength(36);
  });
});
