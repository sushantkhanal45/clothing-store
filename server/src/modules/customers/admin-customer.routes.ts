import { listCustomersQuerySchema } from "@clothing-store/shared";
import { Router } from "express";
import type { z } from "zod";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import { validate } from "../../core/middleware/validate.js";
import { listCustomers } from "./admin-customer.service.js";

/** /api/v1/admin/customers: everyone who has ordered, one per phone number (signed-in admins only). */
export const adminCustomerRouter = Router();

adminCustomerRouter.use(authenticateAdmin);

adminCustomerRouter.get("/", validate({ query: listCustomersQuerySchema }), async (_req, res) => {
  res.json(await listCustomers(res.locals.validated.query as z.output<typeof listCustomersQuerySchema>));
});
