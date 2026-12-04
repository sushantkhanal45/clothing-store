import {
  homepageConfigurationSchema,
  type HomepageConfigurationInput,
} from "@clothing-store/shared";

import { Router } from "express";

import {
  authenticateAdmin,
} from "../../core/middleware/authenticate-admin.js";

import {
  validate,
} from "../../core/middleware/validate.js";

import {
  getHomepageConfiguration,
  saveHomepageConfiguration,
} from "./homepage.service.js";

export const adminHomepageRouter = Router();

adminHomepageRouter.use(authenticateAdmin);

/**
 * GET /api/v1/admin/homepage
 *
 * Get homepage configuration for admin.
 */
adminHomepageRouter.get("/", async (_req, res) => {
  const configuration = await getHomepageConfiguration();

  res.json(configuration);
});

/**
 * PUT /api/v1/admin/homepage
 *
 * Update homepage configuration.
 */
adminHomepageRouter.put(
  "/",
  validate({
    body: homepageConfigurationSchema,
  }),
  async (_req, res) => {
    const configuration =
      res.locals.validated.body as HomepageConfigurationInput;

    const saved = await saveHomepageConfiguration(
      configuration,
      res.locals.admin!,
    );

    res.json(saved);
  },
);