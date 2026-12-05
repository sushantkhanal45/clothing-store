import {
  createAdminOrderSchema,
  IDEMPOTENCY_HEADER,
  listOrdersQuerySchema,
  updateOrderStatusSchema,
} from "@clothing-store/shared";
import { Router } from "express";
import { z } from "zod";
import { AppError } from "../../core/errors/app-error.js";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import { validate } from "../../core/middleware/validate.js";
import {
  changeOrderStatus,
  createAdminOrder,
  getOrder,
  listOrders,
  type CreateAdminOrderData,
} from "./admin-order.service.js";

/** /api/v1/admin/orders: only for signed-in admins (session cookie checked on every request). */
export const adminOrderRouter = Router();

adminOrderRouter.use(authenticateAdmin);

export const orderNumberParams = z.object({
  orderNumber: z.string().regex(/^[A-Z0-9]+-\d{6}-\d{4,}$/, "Invalid order number"),
});

adminOrderRouter.get("/", validate({ query: listOrdersQuerySchema }), async (_req, res) => {
  res.json(await listOrders(res.locals.validated.query as z.output<typeof listOrdersQuerySchema>));
});

const idempotencyKey = z.uuid();

/**
 * An order the admin took on WhatsApp, by phone, on social media or in the shop. Like the
 * checkout it needs a UUID in the Idempotency-Key header: a retry with the same key returns
 * the same order (200) instead of saving it twice.
 */
adminOrderRouter.post("/", validate({ body: createAdminOrderSchema }), async (req, res) => {
  const key = idempotencyKey.safeParse(req.get(IDEMPOTENCY_HEADER));
  if (!key.success) throw AppError.badRequest(`Send a UUID in the ${IDEMPOTENCY_HEADER} header`);

  const { order, created } = await createAdminOrder(
    key.data,
    res.locals.validated.body as CreateAdminOrderData,
    res.locals.admin!,
  );
  res.status(created ? 201 : 200).json({ order });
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
