import { Router } from "express";

import {
  getHomepageConfiguration,
} from "./homepage.service.js";

export const homepageRouter = Router();

/**
 * GET /api/v1/homepage
 *
 * Public homepage configuration.
 */
homepageRouter.get("/", async (_req, res) => {
  const configuration = await getHomepageConfiguration();

  res.json(configuration);
});