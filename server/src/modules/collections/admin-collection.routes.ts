import { collectionInputSchema, reorderCollectionsSchema } from "@clothing-store/shared";
import { Router } from "express";
import { z } from "zod";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import { validate } from "../../core/middleware/validate.js";
import { createCollection, deleteCollection, listAdminCollections, reorderCollections, updateCollection } from "./collection.service.js";

/**
 * /api/v1/admin/collections: New Arrivals, Sale and the like, signed-in admins only.
 * Every change answers with the whole list, as GET does.
 */
export const adminCollectionRouter = Router();

adminCollectionRouter.use(authenticateAdmin);

const slugParams = z.object({ slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid collection") });
type Input = z.output<typeof collectionInputSchema>;

adminCollectionRouter.get("/", async (_req, res) => {
  res.json({ collections: await listAdminCollections() });
});

adminCollectionRouter.post("/", validate({ body: collectionInputSchema }), async (_req, res) => {
  res.status(201).json({ collections: await createCollection(res.locals.validated.body as Input) });
});

// Before "/:slug", so "order" isn't read as a collection.
adminCollectionRouter.put("/order", validate({ body: reorderCollectionsSchema }), async (_req, res) => {
  res.json({ collections: await reorderCollections(res.locals.validated.body as z.output<typeof reorderCollectionsSchema>) });
});

adminCollectionRouter.put("/:slug", validate({ params: slugParams, body: collectionInputSchema }), async (_req, res) => {
  const { slug } = res.locals.validated.params as z.output<typeof slugParams>;
  res.json({ collections: await updateCollection(slug, res.locals.validated.body as Input) });
});

adminCollectionRouter.delete("/:slug", validate({ params: slugParams }), async (_req, res) => {
  const { slug } = res.locals.validated.params as z.output<typeof slugParams>;
  res.json({ collections: await deleteCollection(slug) });
});
