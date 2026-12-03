import { dashboardQuerySchema } from "@clothing-store/shared";
import { Router } from "express";
import type { z } from "zod";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import { validate } from "../../core/middleware/validate.js";
import { getDashboard } from "./admin-dashboard.service.js";

/** /api/v1/admin/dashboard: sales, orders to handle and stock to top up (signed-in admins only). */
export const adminDashboardRouter = Router();

adminDashboardRouter.use(authenticateAdmin);

adminDashboardRouter.get("/", validate({ query: dashboardQuerySchema }), async (_req, res) => {
  const { range } = res.locals.validated.query as z.output<typeof dashboardQuerySchema>;
  res.json(await getDashboard(range));
});
