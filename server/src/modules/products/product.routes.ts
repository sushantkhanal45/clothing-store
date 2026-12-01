import { Router } from "express";
import { z } from "zod";
import { validate } from "../../core/middleware/validate.js";
import { getPublicProduct, listPublicProducts } from "./product.service.js";

/** Public storefront routes: read-only, published products only. */
export const productRouter = Router();

productRouter.get("/", async (_req, res) => {
  res.json({ products: await listPublicProducts() });
});

productRouter.get("/:slug", validate({ params: z.object({ slug: z.string().min(1).max(200) }) }), async (_req, res) => {
  const { slug } = res.locals.validated.params as { slug: string };
  res.json({ product: await getPublicProduct(slug) });
});
