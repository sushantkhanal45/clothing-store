import { Router } from "express";
import { requireDatabase } from "./core/middleware/require-database.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { orderRouter } from "./modules/orders/order.routes.js";
import { productRouter } from "./modules/products/product.routes.js";

/**
 * /api/v1 router. One API instance serves one client store.
 * Public storefront routes are open; admin routes will be mounted with
 * authenticate + authorise (role) middleware.
 */
export const apiV1Router = Router();

apiV1Router.use("/health", healthRouter);
apiV1Router.use("/products", requireDatabase, productRouter);
apiV1Router.use("/orders", requireDatabase, orderRouter);
