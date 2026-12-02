import { Router } from "express";
import { getPublicStoreProfile } from "./settings.service.js";

/** /api/v1/store: the store's public details (name, contact, social links) for the shop. */
export const storeRouter = Router();

storeRouter.get("/", async (_req, res) => {
  res.json({ store: await getPublicStoreProfile() });
});
