import { createOrderSchema, IDEMPOTENCY_HEADER } from "@clothing-store/shared";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { AppError } from "../../core/errors/app-error.js";
import { validate } from "../../core/middleware/validate.js";
import { createOrder, type CreateOrderData } from "./order.service.js";

export const orderRouter = Router();

/** Guest checkout is public, so creating orders gets its own, tighter limit per IP. */
const orderLimiter = rateLimit({
  windowMs: 10 * 60_000,
  limit: process.env.NODE_ENV === "test" ? 1_000 : 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { code: "TOO_MANY_REQUESTS", message: "Too many orders from this connection. Please wait a few minutes." } },
});

const idempotencyKey = z.uuid();

orderRouter.post("/", orderLimiter, validate({ body: createOrderSchema }), async (req, res) => {
  const key = idempotencyKey.safeParse(req.get(IDEMPOTENCY_HEADER));
  if (!key.success) throw AppError.badRequest(`Send a UUID in the ${IDEMPOTENCY_HEADER} header`);

  const { order, created } = await createOrder(key.data, res.locals.validated.body as CreateOrderData);
  res.status(created ? 201 : 200).json({ order });
});
