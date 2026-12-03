import { Router } from "express";
import { listPublicCollections } from "./collection.service.js";

/** GET /api/v1/collections: the collections the shop shows (visible ones), in order. */
export const collectionRouter = Router();

collectionRouter.get("/", async (_req, res) => {
  res.json({ collections: await listPublicCollections() });
});
