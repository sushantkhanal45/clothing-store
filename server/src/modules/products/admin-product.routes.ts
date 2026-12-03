import { importProductsSchema, listProductsQuerySchema, productInputSchema, updateStockSchema } from "@clothing-store/shared";
import express, { Router } from "express";
import { z } from "zod";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import { validate } from "../../core/middleware/validate.js";
import { createProduct, exportProducts, getProduct, importProducts, listProducts, updateProduct, updateStock } from "./admin-product.service.js";

/** /api/v1/admin/products: the whole catalogue (drafts and archived too), signed-in admins only. */
export const adminProductRouter = Router();

/** Full path of the bulk import, which app.ts leaves out of its 1 MB body limit. */
export const PRODUCT_IMPORT_PATH = "/api/v1/admin/products/import";

adminProductRouter.use(authenticateAdmin);

const idParams = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid product id") });

adminProductRouter.get("/", validate({ query: listProductsQuerySchema }), async (_req, res) => {
  res.json(await listProducts(res.locals.validated.query as z.output<typeof listProductsQuerySchema>));
});

const exportQuery = listProductsQuerySchema.pick({ status: true, q: true, stock: true });

/** CSV of every product the list would show (all pages), in the bulk import's columns. */
adminProductRouter.get("/export", validate({ query: exportQuery }), async (_req, res) => {
  const csv = await exportProducts(res.locals.validated.query as z.output<typeof exportQuery>);
  const day = new Date().toISOString().slice(0, 10);
  res.type("text/csv; charset=utf-8").attachment(`products-${day}.csv`).send(csv);
});

/**
 * Bulk import. A whole catalogue can be larger than the API's usual 1 MB body limit, so this
 * route reads its own body (app.ts skips it), and only after sign-in has been checked.
 */
adminProductRouter.post("/import", express.json({ limit: "10mb" }), validate({ body: importProductsSchema }), async (_req, res) => {
  res.json(await importProducts(res.locals.validated.body as z.output<typeof importProductsSchema>));
});

adminProductRouter.post("/", validate({ body: productInputSchema }), async (_req, res) => {
  res.status(201).json({ product: await createProduct(res.locals.validated.body as z.output<typeof productInputSchema>) });
});

adminProductRouter.get("/:id", validate({ params: idParams }), async (_req, res) => {
  const { id } = res.locals.validated.params as z.output<typeof idParams>;
  res.json({ product: await getProduct(id) });
});

adminProductRouter.put("/:id", validate({ params: idParams, body: productInputSchema }), async (_req, res) => {
  const { id } = res.locals.validated.params as z.output<typeof idParams>;
  res.json({ product: await updateProduct(id, res.locals.validated.body as z.output<typeof productInputSchema>) });
});

adminProductRouter.patch("/:id/stock", validate({ params: idParams, body: updateStockSchema }), async (_req, res) => {
  const { id } = res.locals.validated.params as z.output<typeof idParams>;
  res.json({ product: await updateStock(id, res.locals.validated.body as z.output<typeof updateStockSchema>) });
});
