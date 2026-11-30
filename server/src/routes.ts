import { Router } from "express";
import { healthRouter } from "./modules/health/health.routes.js";

/**
 * /api/v1 router. One API instance serves one client store.
 * Public storefront routes are open; admin routes will be mounted with
 * authenticate + authorise (role) middleware.
 */
export const apiV1Router = Router();

apiV1Router.use("/health", healthRouter);
