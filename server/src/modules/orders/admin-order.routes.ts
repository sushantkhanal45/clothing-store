import { listOrdersQuerySchema, updateOrderStatusSchema } from "@clothing-store/shared";
import { Router } from "express";
import { z } from "zod";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import { validate } from "../../core/middleware/validate.js";
import { changeOrderStatus, getOrder, listOrders } from "./admin-order.service.js";

/** /api/v1/admin/orders: only for signed-in admins (session cookie checked on every request). */
export const adminOrderRouter = Router();

adminOrderRouter.use(authenticateAdmin);

export const orderNumberParams = z.object({
  orderNumber: z.string().regex(/^[A-Z0-9]+-\d{6}-\d{4,}$/, "Invalid order number"),
});

adminOrderRouter.get("/", validate({ query: listOrdersQuerySchema }), async (_req, res) => {
  res.json(await listOrders(res.locals.validated.query as z.output<typeof listOrdersQuerySchema>));
});

adminOrderRouter.get("/:orderNumber", validate({ params: orderNumberParams }), async (_req, res) => {
  const { orderNumber } = res.locals.validated.params as z.output<typeof orderNumberParams>;
  res.json({ order: await getOrder(orderNumber) });
});

adminOrderRouter.patch(
  "/:orderNumber/status",
  validate({ params: orderNumberParams, body: updateOrderStatusSchema }),
  async (_req, res) => {
    const { orderNumber } = res.locals.validated.params as z.output<typeof orderNumberParams>;
    const body = res.locals.validated.body as z.output<typeof updateOrderStatusSchema>;
    res.json({ order: await changeOrderStatus(orderNumber, body, res.locals.admin!) });
  },
);
