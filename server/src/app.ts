import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import type { Env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./core/middleware/error-handler.js";
import { createDocsRouter } from "./docs/docs.routes.js";
import { PRODUCT_IMPORT_PATH } from "./modules/products/admin-product.routes.js";
import { apiV1Router } from "./routes.js";

type AppConfig = Pick<Env, "CORS_ORIGINS" | "NODE_ENV"> & Partial<Pick<Env, "API_DOCS">>;

/** Builds the Express app without starting a listener, so tests can drive it with Supertest. */
export function createApp(config: AppConfig): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // API docs (Swagger UI) at /api/docs: on in development, in production only with API_DOCS=true.
  // Mounted before helmet, whose strict Content-Security-Policy would block the Swagger UI page.
  if (config.NODE_ENV !== "production" || config.API_DOCS === "true") {
    app.use("/api", createDocsRouter());
  }

  app.use(helmet());
  app.use(
    cors({
      origin: config.CORS_ORIGINS,
      credentials: true, // admin auth uses HttpOnly cookies
    }),
  );
  // Bodies up to 1 MB. Bulk product import reads its own, larger body after checking sign-in (admin-product.routes.ts).
  const json = express.json({ limit: "1mb" });
  app.use((req, res, next) => (req.method === "POST" && req.path === PRODUCT_IMPORT_PATH ? next() : json(req, res, next)));
  app.use(cookieParser());

  // A coarse flood limit, kept in each instance's memory (a database write per request would cost
  // too much). The limits that guard passwords, reset links and orders are shared through MongoDB.
  app.use(
    "/api",
    rateLimit({
      windowMs: 60_000,
      limit: config.NODE_ENV === "test" ? 10_000 : 300,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
  );

  app.use("/api/v1", apiV1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
