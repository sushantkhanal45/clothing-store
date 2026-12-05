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
  /**
   * Its photo on the homepage's "Shop by category" tiles: a link (https://…) or a photo on this
   * site (/images/…). Empty: the tile shows a photo of a product in it.
   */
  image: string;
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

const item = (department: string, name: string, slug: string, image = ""): CategoryItem => ({ slug: `${department}-${slug}`, name, description: "", image, visible: true });
const department = (slug: string, name: string, image: string, children: [name: string, slug: string, image?: string][]): Department => ({
  slug,
  name,
  description: "",
  image,
  visible: true,
  children: children.map(([childName, childSlug, childImage]) => item(slug, childName, childSlug, childImage)),
});

/**
 * The starting categories, until the owner changes them in the admin. Their photos are the shop's
 * demo photos in client/public/images (IMAGES in client/src/constants/images.ts).
 */
export const DEFAULT_CATEGORIES: Department[] = [
  department("women", "Women", "/images/products/pleated-wide-leg-trousers.jpg", [
    ["Tops", "tops"],
    ["T-shirts", "t-shirts"],
    ["Shirts", "shirts"],
    ["Dresses", "dresses"],
    ["Jeans", "jeans"],
    ["Trousers", "trousers"],
    ["Skirts", "skirts"],
    ["Jackets", "jackets"],
    ["Hoodies", "hoodies"],
    ["Ethnic Wear", "ethnic-wear", "/images/lifestyle/bridal-lehenga.jpg"],
    ["Activewear", "activewear"],
  ]),
  department("men", "Men", "/images/products/gloss-puffer-jacket.jpg", [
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
  department("kids", "Kids", "/images/lifestyle/kids-yellow-sundress.jpg", [
    ["Boys", "boys"],
    ["Girls", "girls"],
    ["Baby Clothing", "baby"],
    ["School Wear", "school-wear"],
    ["Kids Sets", "sets"],
  ]),
  department("footwear", "Footwear", "/images/products/suede-chelsea-boots.jpg", [
    ["Sneakers", "sneakers"],
    ["Casual Shoes", "casual"],
    ["Formal Shoes", "formal"],
    ["Sandals", "sandals"],
    ["Boots", "boots"],
  ]),
  department("accessories", "Accessories", "/images/products/leather-crossbody-bag.jpg", [
    ["Bags", "bags"],
    ["Belts", "belts"],
    ["Caps", "caps"],
    ["Wallets", "wallets"],
    ["Sunglasses", "sunglasses"],
    ["Watches", "watches"],
  ]),
];

/**
 * A department or category by its slug, with its department (null for a department) and whether
 * the shop shows it: a hidden department hides its categories too.
 */
export function findCategory(departments: Department[], slug: string): { item: CategoryItem; department: Department | null; shown: boolean } | null {
  for (const department of departments) {
    if (department.slug === slug) return { item: department, department: null, shown: department.visible };
    const child = department.children.find((c) => c.slug === slug);
    if (child) return { item: child, department, shown: department.visible && child.visible };
  }
  return null;
}

/** Shop categories a product can go in (any department, hidden ones too), in menu order. */
export const productCategoriesOf = (departments: Department[]) =>
  departments.flatMap((d) => d.children.map((c) => ({ slug: c.slug, name: c.name, department: d.name, visible: d.visible && c.visible })));

/* ---------- Admin input ---------- */

/** A photo on this site, as the starting categories have: "/images/products/x.jpg". */
const SITE_PHOTO = /^\/images(?:\/[\w-]+)+\.(?:jpe?g|png|webp|avif)$/i;

/** True for a link the admin can paste as a photo: a full https:// address. */
export const isPhotoLink = (link: string) => /^https:\/\/[^/\s]+\.[^/\s]+\S*$/i.test(link);

/** A department's or category's photo: a link, a photo on this site, or "" for none. */
export const categoryPhotoSchema = z
  .string()
  .trim()
  .max(500, "That link is too long")
  .refine((image) => image === "" || isPhotoLink(image) || SITE_PHOTO.test(image), "Use a full link starting with https://");

const categoryFields = z.object({
  name: z.string().trim().min(1, "Enter a name").max(40, "Keep the name to 40 characters"),
  description: z.string().trim().max(300, "Keep the description to 300 characters").default(""),
  visible: z.boolean().default(true),
});

/** POST /admin/categories: a department (no `parent`), or a category inside the department `parent`. */
export const createCategorySchema = categoryFields.extend({
  image: categoryPhotoSchema.default(""),
  parent: z.string().regex(SLUG, "Choose a department").nullable().default(null),
});
export type CreateCategoryInput = z.input<typeof createCategorySchema>;

/**
 * PUT /admin/categories/:slug: name, description, photo and visibility. The slug and department
 * stay. Without `image` the photo stays as it is, so hiding one from the list needn't send it.
 */
export const updateCategorySchema = categoryFields.extend({
  image: categoryPhotoSchema.optional(),
});
export type UpdateCategoryInput = z.input<typeof updateCategorySchema>;

/** PUT /admin/categories/order: the departments (`parent` null) or one department's categories, in their new order. */
export const reorderCategoriesSchema = z.object({
  parent: z.string().regex(SLUG).nullable(),
  order: z.array(z.string().regex(SLUG)).min(1).max(200),
});
export type ReorderCategoriesInput = z.input<typeof reorderCategoriesSchema>;
