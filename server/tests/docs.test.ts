import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

describe("API docs (Swagger)", () => {
  it("serves the OpenAPI document with the endpoints that exist", async () => {
    const app = createApp({ NODE_ENV: "development", CORS_ORIGINS: ["http://localhost:3000"] });
    const res = await request(app).get("/api/docs.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe("3.1.0");
    expect(Object.keys(res.body.paths).sort()).toEqual(
      [
        "/admin/auth/forgot-password",
        "/admin/auth/login",
        "/admin/auth/logout",
        "/admin/auth/me",
        "/admin/auth/password",
        "/admin/auth/reset-password",
        "/admin/categories",
        "/admin/categories/order",
        "/admin/categories/{slug}",
        "/admin/collections",
        "/admin/collections/order",
        "/admin/collections/{slug}",
        "/admin/customers",
        "/admin/dashboard",
        "/admin/homepage",
        "/admin/orders",
        "/admin/orders/{orderNumber}",
        "/admin/orders/{orderNumber}/status",
        "/admin/products",
        "/admin/products/export",
        "/admin/products/import",
        "/admin/products/{id}",
        "/admin/products/{id}/stock",
        "/admin/settings",
        "/collections",
        "/health",
        "/homepage",
        "/orders",
        "/orders/lookup",
        "/products",
        "/products/{slug}",
        "/store",
      ].sort(),
    );
    // Request bodies come from the routes' own Zod schemas.
    const orderBody = res.body.paths["/orders"].post.requestBody.content["application/json"].schema;
    expect(orderBody.required).toEqual(["customer", "items"]);
  });

  it("serves the Swagger UI page", async () => {
    const app = createApp({ NODE_ENV: "development", CORS_ORIGINS: ["http://localhost:3000"] });
    const res = await request(app).get("/api/docs/").redirects(1);
    expect(res.status).toBe(200);
    expect(res.text).toContain("swagger-ui");
  });

  it("is off in production unless API_DOCS=true", async () => {
    const off = createApp({ NODE_ENV: "production", CORS_ORIGINS: ["http://localhost:3000"] });
    expect((await request(off).get("/api/docs.json")).status).toBe(404);
    const on = createApp({ NODE_ENV: "production", CORS_ORIGINS: ["http://localhost:3000"], API_DOCS: "true" });
    expect((await request(on).get("/api/docs.json")).status).toBe(200);
  });
});
