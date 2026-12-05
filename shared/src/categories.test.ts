import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { categoryPhotoSchema, DEFAULT_CATEGORIES, departmentSlugOf, findCategory, newCategorySlug, productCategoriesOf, type Department } from "./categories.js";
import { homepageConfigurationSchema, tileCategory } from "./homepage.js";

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

  it("start with the demo photos in client/public/images on every department", () => {
    for (const d of DEFAULT_CATEGORIES) expect(d.image).not.toBe("");
    const photos = DEFAULT_CATEGORIES.flatMap((d) => [d.image, ...d.children.map((c) => c.image)]).filter(Boolean);
    expect(photos).toHaveLength(6);
    for (const photo of photos) {
      expect(categoryPhotoSchema.safeParse(photo).success).toBe(true);
      expect(existsSync(new URL(`../../client/public${photo}`, import.meta.url)), photo).toBe(true);
    }
  });
});

describe("category photos", () => {
  it("are a full https link, a photo on this site, or none", () => {
    for (const ok of ["", "https://res.cloudinary.com/shop/image/upload/v1/women.jpg", "https://example.com/a.webp?w=900", "/images/products/x.jpg"]) {
      expect(categoryPhotoSchema.safeParse(ok).success, ok).toBe(true);
    }
    for (const bad of ["http://example.com/a.jpg", "javascript:alert(1)", "images/x.jpg", "/images/../admin.jpg", "/admin", "https://localhost"]) {
      expect(categoryPhotoSchema.safeParse(bad).success, bad).toBe(false);
    }
  });
});

describe("findCategory", () => {
  const departments: Department[] = [
    {
      ...DEFAULT_CATEGORIES[0]!,
      visible: false,
      children: DEFAULT_CATEGORIES[0]!.children.map((c) => ({ ...c, visible: true })),
    },
    { ...DEFAULT_CATEGORIES[1]!, children: DEFAULT_CATEGORIES[1]!.children.map((c) => ({ ...c, visible: c.slug !== "men-shorts" })) },
  ];

  it("finds departments and categories, with whether the shop shows them", () => {
    expect(findCategory(departments, "men")).toMatchObject({ item: { name: "Men" }, department: null, shown: true });
    expect(findCategory(departments, "men-shirts")).toMatchObject({ item: { name: "Shirts" }, department: { slug: "men" }, shown: true });
    expect(findCategory(departments, "men-shorts")?.shown).toBe(false);
    // A hidden department hides its categories.
    expect(findCategory(departments, "women-tops")?.shown).toBe(false);
    expect(findCategory(departments, "kids")).toBeNull();
  });
});

describe("Shop by category tiles", () => {
  const section = (tiles: unknown[]) => ({
    sections: [{ id: "categories", type: "category-tiles", enabled: true, heading: "Shop by category", tiles }],
  });

  it("take a department or category, or an older link tile", () => {
    expect(homepageConfigurationSchema.safeParse(section([{ category: "women" }, { category: "women-ethnic-wear" }])).success).toBe(true);
    expect(homepageConfigurationSchema.safeParse(section([{ label: "Women", href: "/categories/women", image: "/images/products/x.jpg" }])).success).toBe(true);
    expect(homepageConfigurationSchema.safeParse(section([{ category: "Women!" }])).success).toBe(false);
    expect(homepageConfigurationSchema.safeParse(section([{ category: "women", label: "Women" }])).success).toBe(false);
    expect(homepageConfigurationSchema.safeParse(section([])).success).toBe(false);
  });

  it("know which category a tile opens", () => {
    expect(tileCategory({ category: "kids" })).toBe("kids");
    expect(tileCategory({ href: "/categories/women-ethnic-wear" })).toBe("women-ethnic-wear");
    expect(tileCategory({ href: "/shop" })).toBeNull();
    expect(tileCategory({ href: "/categories/women?sort=new" })).toBeNull();
  });
});
