import { createCategorySchema, reorderCategoriesSchema, updateCategorySchema } from "@clothing-store/shared";
import { Router } from "express";
import { z } from "zod";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import { validate } from "../../core/middleware/validate.js";
import { createCategory, deleteCategory, listAdminCategories, reorderCategories, updateCategory } from "./category.service.js";

/**
 * /api/v1/admin/categories: the shop's departments and categories, signed-in admins only.
 * Every change answers with the whole list, as GET does.
 */
export const adminCategoryRouter = Router();

adminCategoryRouter.use(authenticateAdmin);

const slugParams = z.object({ slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid category") });

adminCategoryRouter.get("/", async (_req, res) => {
  res.json({ departments: await listAdminCategories() });
});

adminCategoryRouter.post("/", validate({ body: createCategorySchema }), async (_req, res) => {
  res.status(201).json({ departments: await createCategory(res.locals.validated.body as z.output<typeof createCategorySchema>) });
});

// Before "/:slug", so "order" isn't read as a category.
adminCategoryRouter.put("/order", validate({ body: reorderCategoriesSchema }), async (_req, res) => {
  res.json({ departments: await reorderCategories(res.locals.validated.body as z.output<typeof reorderCategoriesSchema>) });
});

adminCategoryRouter.put("/:slug", validate({ params: slugParams, body: updateCategorySchema }), async (_req, res) => {
  const { slug } = res.locals.validated.params as z.output<typeof slugParams>;
  res.json({ departments: await updateCategory(slug, res.locals.validated.body as z.output<typeof updateCategorySchema>) });
});

adminCategoryRouter.delete("/:slug", validate({ params: slugParams }), async (_req, res) => {
  const { slug } = res.locals.validated.params as z.output<typeof slugParams>;
  res.json({ departments: await deleteCategory(slug) });
});
