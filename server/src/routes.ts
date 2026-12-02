
import { Router } from "express";
import { requireDatabase } from "./core/middleware/require-database.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { orderRouter } from "./modules/orders/order.routes.js";
import { productRouter } from "./modules/products/product.routes.js";

/**
 * API v1 router.
 * One API instance serves one client store.
 */
export const apiV1Router = Router();

apiV1Router.use("/health", healthRouter);

apiV1Router.use("/products", requireDatabase, productRouter);

apiV1Router.use("/orders", requireDatabase, orderRouter);

// Admin authentication requires an available database.
apiV1Router.use("/admin/auth", requireDatabase, authRouter);
