import type { AdminDepartment, CreateCategoryInput, ReorderCategoriesInput, UpdateCategoryInput } from "@clothing-store/shared";
import { adminRequest } from "./admin-api";

type List = { departments: AdminDepartment[] };

/** GET /admin/categories: departments and their categories, with product counts. Every change below answers with the same list. */
export async function listCategories(signal?: AbortSignal): Promise<AdminDepartment[]> {
  return (await adminRequest<List>("/categories", { signal })).departments;
}

/** POST /admin/categories: a department (`parent` null) or a category inside one. */
export async function createCategory(input: CreateCategoryInput): Promise<AdminDepartment[]> {
  return (await adminRequest<List>("/categories", { method: "POST", body: input })).departments;
}

/** PUT /admin/categories/:slug: name, description, photo and visibility. Without `image` the photo stays. */
export async function updateCategory(slug: string, input: UpdateCategoryInput): Promise<AdminDepartment[]> {
  return (await adminRequest<List>(`/categories/${slug}`, { method: "PUT", body: input })).departments;
}

/** DELETE /admin/categories/:slug: only an empty category, or a department without categories. */
export async function deleteCategory(slug: string): Promise<AdminDepartment[]> {
  return (await adminRequest<List>(`/categories/${slug}`, { method: "DELETE" })).departments;
}

/** PUT /admin/categories/order: the departments, or one department's categories, in a new order. */
export async function reorderCategories(input: ReorderCategoriesInput): Promise<AdminDepartment[]> {
  return (await adminRequest<List>("/categories/order", { method: "PUT", body: input })).departments;
}
