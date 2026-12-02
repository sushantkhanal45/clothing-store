import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { buildOpenApiDocument } from "./openapi.js";

/**
 * Interactive API docs:
 *   /api/docs        Swagger UI (try each endpoint in the browser)
 *   /api/docs.json   the raw OpenAPI document (import into Postman or Insomnia)
 *
 * On in development; in production only when API_DOCS=true (see app.ts).
 */
export function createDocsRouter(): Router {
  const document = buildOpenApiDocument();
  const router = Router();

  router.get("/docs.json", (_req, res) => {
    res.json(document);
  });
  router.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(document, {
      customSiteTitle: "Clothing Store API",
      swaggerOptions: {
        // Send cookies, so admin endpoints work after signing in with "Try it out".
        withCredentials: true,
        persistAuthorization: true,
        tryItOutEnabled: true,
        displayRequestDuration: true,
        docExpansion: "list",
      },
    }),
  );
  return router;
}
