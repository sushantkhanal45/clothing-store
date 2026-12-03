import { Router } from "express";
import { getPublicStore } from "./settings.service.js";

/** /api/v1/store: the store's public details (name, contact, social links), delivery charges and ways to pay. */
export const storeRouter = Router();

storeRouter.get("/", async (_req, res) => {
  res.json(await getPublicStore());
});
