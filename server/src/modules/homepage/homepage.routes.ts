import { Router } from "express";

import {
  getHomepageConfiguration,
} from "./homepage.service.js";

export const homepageRouter = Router();

/**
 * GET /api/v1/homepage
 *
 * Public homepage configuration. Who last saved it (an admin's name) is for the admin only.
 */
homepageRouter.get("/", async (_req, res) => {
  const { updatedBy: _admin, ...configuration } = await getHomepageConfiguration();

  res.json(configuration);
});