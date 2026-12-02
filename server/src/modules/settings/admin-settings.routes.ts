import { updateAdminSettingsSchema } from "@clothing-store/shared";
import { Router } from "express";
import type { z } from "zod";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import { validate } from "../../core/middleware/validate.js";
import { getAdminSettings, updateAdminSettings } from "./settings.service.js";

/** /api/v1/admin/settings: store switches, signed-in admins only. */
export const adminSettingsRouter = Router();

adminSettingsRouter.use(authenticateAdmin);

adminSettingsRouter.get("/", async (_req, res) => {
  res.json({ settings: await getAdminSettings() });
});

adminSettingsRouter.patch("/", validate({ body: updateAdminSettingsSchema }), async (_req, res) => {
  const changes = res.locals.validated.body as z.output<typeof updateAdminSettingsSchema>;
  res.json({ settings: await updateAdminSettings(changes, res.locals.admin!) });
});
