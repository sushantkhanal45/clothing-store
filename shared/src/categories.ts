import { z } from "zod";
import { slugify } from "./admin-products.js";

/* ---------- Categories: departments (Women, Men…) and the categories inside them ---------- */

/**
 * A category inside a department, e.g. Women › Tops. Products go in these.
 * Its slug starts with the department's ("women-tops"), and a department's slug has no
 * hyphen, so the department of any product is the first part of its category slug.
 */
export type CategoryItem = {
  slug: string;
  name: string;
  /** Shown at the top of the category's page. Empty: the shop writes a short line itself. */
  description: string;
  /** Hidden: not in the menu, and its page is gone. Its products still show in Shop all and search. */
  visible: boolean;
};

/** A department (the top of the shop's menu) and its categories, in menu order. */
export type Department = CategoryItem & { children: CategoryItem[] };

/** Admin list: each with how many products (any status) are in it. */
export type AdminCategoryItem = CategoryItem & { products: number };
export type AdminDepartment = AdminCategoryItem & { children: AdminCategoryItem[] };

/** "women-tops" → "women" */
export const departmentSlugOf = (categorySlug: string) => categorySlug.split("-")[0] ?? "";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A new department's or category's slug, never one in `taken`. Slugs don't change after that. */
export function newCategorySlug(name: string, parent: string | null, taken: ReadonlySet<string>): string {
  // A department's slug has no hyphen: "Home & Living" → "homeliving".
  const base = parent ? `${parent}-${slugify(name) || "category"}` : slugify(name).replace(/-/g, "").slice(0, 30) || "department";
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const slug = parent ? `${base}-${n}` : `${base}${n}`;
    if (!taken.has(slug)) return slug;
  }
}

const item = (department: string, name: string, slug: string): CategoryItem => ({ slug: `${department}-${slug}`, name, description: "", visible: true });
const department = (slug: string, name: string, children: [name: string, slug: string][]): Department => ({
  slug,
  name,
  description: "",
  visible: true,
  children: children.map(([childName, childSlug]) => item(slug, childName, childSlug)),
});

/** The starting categories, until the owner changes them in the admin. */
export const DEFAULT_CATEGORIES: Department[] = [
  department("women", "Women", [
    ["Tops", "tops"],
    ["T-shirts", "t-shirts"],
    ["Shirts", "shirts"],
    ["Dresses", "dresses"],
    ["Jeans", "jeans"],
    ["Trousers", "trousers"],
    ["Skirts", "skirts"],
    ["Jackets", "jackets"],
    ["Hoodies", "hoodies"],
    ["Ethnic Wear", "ethnic-wear"],
    ["Activewear", "activewear"],
  ]),
  department("men", "Men", [
    ["T-shirts", "t-shirts"],
    ["Shirts", "shirts"],
    ["Jeans", "jeans"],
    ["Trousers", "trousers"],
    ["Shorts", "shorts"],
    ["Jackets", "jackets"],
    ["Hoodies", "hoodies"],
    ["Ethnic Wear", "ethnic-wear"],
    ["Activewear", "activewear"],
  ]),
  department("kids", "Kids", [
    ["Boys", "boys"],
    ["Girls", "girls"],
    ["Baby Clothing", "baby"],
    ["School Wear", "school-wear"],
    ["Kids Sets", "sets"],
  ]),
  department("footwear", "Footwear", [
    ["Sneakers", "sneakers"],
    ["Casual Shoes", "casual"],
    ["Formal Shoes", "formal"],
    ["Sandals", "sandals"],
    ["Boots", "boots"],
  ]),
  department("accessories", "Accessories", [
    ["Bags", "bags"],
    ["Belts", "belts"],
    ["Caps", "caps"],
    ["Wallets", "wallets"],
    ["Sunglasses", "sunglasses"],
    ["Watches", "watches"],
  ]),
];

/** Shop categories a product can go in (any department, hidden ones too), in menu order. */
export const productCategoriesOf = (departments: Department[]) =>
  departments.flatMap((d) => d.children.map((c) => ({ slug: c.slug, name: c.name, department: d.name, visible: d.visible && c.visible })));

/* ---------- Admin input ---------- */

const categoryFields = z.object({
  name: z.string().trim().min(1, "Enter a name").max(40, "Keep the name to 40 characters"),
  description: z.string().trim().max(300, "Keep the description to 300 characters").default(""),
  visible: z.boolean().default(true),
});

/** POST /admin/categories: a department (no `parent`), or a category inside the department `parent`. */
export const createCategorySchema = categoryFields.extend({
  parent: z.string().regex(SLUG, "Choose a department").nullable().default(null),
});
export type CreateCategoryInput = z.input<typeof createCategorySchema>;

/** PUT /admin/categories/:slug: name, description and visibility. The slug and department stay. */
export const updateCategorySchema = categoryFields;
export type UpdateCategoryInput = z.input<typeof updateCategorySchema>;

/** PUT /admin/categories/order: the departments (`parent` null) or one department's categories, in their new order. */
export const reorderCategoriesSchema = z.object({
  parent: z.string().regex(SLUG).nullable(),
  order: z.array(z.string().regex(SLUG)).min(1).max(200),
});
export type ReorderCategoriesInput = z.input<typeof reorderCategoriesSchema>;
