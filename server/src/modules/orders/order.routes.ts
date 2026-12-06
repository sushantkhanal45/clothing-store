import { createOrderSchema, IDEMPOTENCY_HEADER, orderLookupSchema } from "@clothing-store/shared";
import { waitUntil } from "@vercel/functions";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { clearPublicCache } from "../../core/cache/public-cache.js";
import { MongoRateLimitStore } from "../../core/security/rate-limit-store.js";
import { z } from "zod";
import { AppError } from "../../core/errors/app-error.js";
import { validate } from "../../core/middleware/validate.js";
import { createOrder, lookupOrder, type CreateOrderData } from "./order.service.js";

export const orderRouter = Router();

/** Guest checkout is public, so creating orders gets its own, tighter limit per IP. */
const orderLimiter = rateLimit({
  store: new MongoRateLimitStore("order-create"),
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
  // Stock went down, so the saved copies of the products go. In the background: the shopper doesn't wait.
  if (created) waitUntil(clearPublicCache());
  res.status(created ? 201 : 200).json({ order });
});

/**
 * Order lookup is public too. Only failed tries count towards its limit, so a shopper can check
 * their order as often as they like, but guessing order numbers and phones is slowed right down.
 */
const lookupLimiter = rateLimit({
  store: new MongoRateLimitStore("order-lookup"),
  windowMs: 15 * 60_000,
  limit: process.env.NODE_ENV === "test" ? 1_000 : 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { code: "TOO_MANY_REQUESTS", message: "Too many tries. Please wait 15 minutes, or contact us with your order number." } },
});

/** POST, not GET, so the phone number doesn't end up in links or server logs. */
orderRouter.post("/lookup", lookupLimiter, validate({ body: orderLookupSchema }), async (_req, res) => {
  res.json({ order: await lookupOrder(res.locals.validated.body as z.output<typeof orderLookupSchema>) });
});
