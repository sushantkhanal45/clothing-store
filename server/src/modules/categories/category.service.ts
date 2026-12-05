import {
  DEFAULT_CATEGORIES,
  departmentSlugOf,
  newCategorySlug,
  type AdminDepartment,
  type CategoryItem,
  type createCategorySchema,
  type Department,
  type reorderCategoriesSchema,
  type updateCategorySchema,
} from "@clothing-store/shared";
import mongoose from "mongoose";
import type { z } from "zod";
import { AppError } from "../../core/errors/app-error.js";
import { Product } from "../products/product.model.js";
import { Category } from "./category.model.js";

/** `image` is missing on rows saved before categories had photos. */
type Row = { slug: string; name: string; parent: string | null; description: string; image?: string; visible: boolean; position: number };

/** The photo each starting department and category comes with ("women" → "/images/products/…"). */
const STARTING_PHOTOS = new Map(DEFAULT_CATEGORIES.flatMap((d) => [[d.slug, d.image], ...d.children.map((c) => [c.slug, c.image] as const)]));

const byPosition = (a: Row, b: Row) => a.position - b.position;
// A row without a photo of its own yet keeps its starting one; "" means the owner removed it.
const toItem = ({ slug, name, description, image, visible }: Row): CategoryItem => ({ slug, name, description, image: image ?? STARTING_PHOTOS.get(slug) ?? "", visible });

/** DEFAULT_CATEGORIES as database rows. */
const defaultRows = (): Row[] =>
  DEFAULT_CATEGORIES.flatMap((d, i) => [
    { slug: d.slug, name: d.name, parent: null, description: d.description, image: d.image, visible: d.visible, position: i },
    ...d.children.map((c, j) => ({ slug: c.slug, name: c.name, parent: d.slug, description: c.description, image: c.image, visible: c.visible, position: j })),
  ]);

/** Every department and category: the saved ones, or the defaults while none are saved. */
async function rows(): Promise<Row[]> {
  const saved = await Category.find({}, { _id: 0, slug: 1, name: 1, parent: 1, description: 1, image: 1, visible: 1, position: 1 }).lean<Row[]>();
  return saved.length ? saved : defaultRows();
}

function toTree(all: Row[]): Department[] {
  return all
    .filter((row) => row.parent === null)
    .sort(byPosition)
    .map((department) => ({
      ...toItem(department),
      children: all.filter((row) => row.parent === department.slug).sort(byPosition).map(toItem),
    }));
}

/** Departments and their categories in menu order, hidden ones included. */
export async function listCategories(): Promise<Department[]> {
  return toTree(await rows());
}

/** The categories products can go in (hidden ones too): slug → current name. */
export async function productCategoryNames(): Promise<Map<string, string>> {
  return new Map((await rows()).filter((row) => row.parent !== null).map((row) => [row.slug, row.name]));
}

/** Department slug → name, for the shop's product lists ("women" → "Women"). */
export async function departmentNames(): Promise<Map<string, string>> {
  return new Map((await rows()).filter((row) => row.parent === null).map((row) => [row.slug, row.name]));
}

/** The admin's list: the tree, with how many products (any status) are in each. */
export async function listAdminCategories(): Promise<AdminDepartment[]> {
  const [tree, counts] = await Promise.all([
    listCategories(),
    Product.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$category.slug", count: { $sum: 1 } } }]),
  ]);
  const productsIn = new Map(counts.map(({ _id, count }) => [_id, count]));
  return tree.map((department) => {
    const children = department.children.map((child) => ({ ...child, products: productsIn.get(child.slug) ?? 0 }));
    return { ...department, products: children.reduce((sum, child) => sum + child.products, 0), children };
  });
}

/** The first change saves the default categories, so it has something to change. */
async function ensureSaved(): Promise<void> {
  if (await Category.exists({})) return;
  try {
    await Category.insertMany(defaultRows(), { ordered: false });
  } catch (error) {
    // Another request saved them at the same moment.
    if ((error as { code?: number }).code !== 11000) throw error;
  }
}

async function findRow(slug: string): Promise<Row> {
  const row = await Category.findOne({ slug }).lean<Row>();
  if (!row) throw AppError.notFound("That category isn't in the shop any more. Reload the page.");
  return row;
}

const nameTaken = (message: string) => new AppError(400, message, "VALIDATION_ERROR", [{ path: ["name"], message }]);

/** Two departments, or two categories in one department, can't share a name. */
async function assertNameFree(name: string, parent: string | null, except?: string): Promise<void> {
  const siblings = await Category.find({ parent, ...(except ? { slug: { $ne: except } } : {}) }, { name: 1 }).lean<{ name: string }[]>();
  if (!siblings.some((sibling) => sibling.name.toLowerCase() === name.toLowerCase())) return;
  throw nameTaken(parent ? `This department already has a category called ${name}.` : `There's already a department called ${name}.`);
}

export async function createCategory(input: z.output<typeof createCategorySchema>): Promise<AdminDepartment[]> {
  await ensureSaved();
  if (input.parent) {
    const parent = await findRow(input.parent);
    if (parent.parent !== null) throw AppError.badRequest("Categories go inside a department.");
  }
  await assertNameFree(input.name, input.parent);
  const all = await Category.find({}, { slug: 1, parent: 1, position: 1 }).lean<Pick<Row, "slug" | "parent" | "position">[]>();
  const positions = all.filter((row) => row.parent === input.parent).map((row) => row.position);
  try {
    await Category.create({
      slug: newCategorySlug(input.name, input.parent, new Set(all.map((row) => row.slug))),
      name: input.name,
      parent: input.parent,
      description: input.description,
      image: input.image,
      visible: input.visible,
      position: positions.length ? Math.max(...positions) + 1 : 0,
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw AppError.conflict("Someone added a category at the same moment. Try again.");
    throw error;
  }
  return listAdminCategories();
}

/** Renames, describes, changes the photo of, hides or shows. Products in a renamed category show the new name. */
export async function updateCategory(slug: string, input: z.output<typeof updateCategorySchema>): Promise<AdminDepartment[]> {
  await ensureSaved();
  const row = await findRow(slug);
  await assertNameFree(input.name, row.parent, slug);
  // Without `image` the photo stays.
  const changes = { name: input.name, description: input.description, visible: input.visible, ...(input.image === undefined ? {} : { image: input.image }) };
  await mongoose.connection.transaction(async (session) => {
    await Category.updateOne({ slug }, { $set: changes }, { session });
    if (row.parent !== null && row.name !== input.name) {
      // Products keep a copy of their category's name. Not an edit to the product, so its updatedAt stays.
      await Product.updateMany({ "category.slug": slug }, { $set: { "category.name": input.name } }, { session, timestamps: false });
    }
  });
  return listAdminCategories();
}

/** Only an empty category or department can be deleted; otherwise it can be hidden. */
export async function deleteCategory(slug: string): Promise<AdminDepartment[]> {
  await ensureSaved();
  const row = await findRow(slug);
  if (row.parent === null) {
    const [children, departments] = await Promise.all([Category.countDocuments({ parent: slug }), Category.countDocuments({ parent: null })]);
    if (children) throw AppError.conflict(`${row.name} still has ${children === 1 ? "1 category" : `${children} categories`} in it. Delete them first, or hide ${row.name} instead.`);
    if (departments === 1) throw AppError.conflict("The shop needs at least one department. Add another one before deleting this.");
  } else {
    const products = await Product.countDocuments({ "category.slug": slug });
    if (products) {
      throw AppError.conflict(`${products === 1 ? "1 product is" : `${products} products are`} in ${row.name}. Move ${products === 1 ? "it" : "them"} to another category first, or hide ${row.name} instead.`);
    }
  }
  await Category.deleteOne({ slug });
  return listAdminCategories();
}

/** Puts the departments (parent null), or one department's categories, in the order given. */
export async function reorderCategories({ parent, order }: z.output<typeof reorderCategoriesSchema>): Promise<AdminDepartment[]> {
  await ensureSaved();
  const siblings = new Set((await Category.find({ parent }, { slug: 1 }).lean<{ slug: string }[]>()).map((row) => row.slug));
  const same = order.length === siblings.size && new Set(order).size === order.length && order.every((slug) => siblings.has(slug));
  if (!same) throw AppError.conflict("The categories changed since this page loaded. Reload the page and try again.");
  await Category.bulkWrite(order.map((slug, position) => ({ updateOne: { filter: { slug }, update: { $set: { position } } } })));
  return listAdminCategories();
}

/** A product's department name, for the shop's lists and filters. */
export const departmentNameOf = (categorySlug: string, departments: Map<string, string>) => departments.get(departmentSlugOf(categorySlug));
