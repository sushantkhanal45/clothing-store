import { listProductsQuerySchema, productInputSchema, updateStockSchema } from "@clothing-store/shared";
import { Router } from "express";
import { z } from "zod";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import { validate } from "../../core/middleware/validate.js";
import { createProduct, getProduct, listProducts, updateProduct, updateStock } from "./admin-product.service.js";

/** /api/v1/admin/products: the whole catalogue (drafts and archived too), signed-in admins only. */
export const adminProductRouter = Router();

adminProductRouter.use(authenticateAdmin);

const idParams = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid product id") });

adminProductRouter.get("/", validate({ query: listProductsQuerySchema }), async (_req, res) => {
  res.json(await listProducts(res.locals.validated.query as z.output<typeof listProductsQuerySchema>));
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
