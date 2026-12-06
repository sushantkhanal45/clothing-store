import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });

describe("GET /api/v1/health", () => {
  it("answers 503 while the database isn't connected, and is never kept", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: "error", database: "disconnected" });
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("answers database routes with a clear 503 while MongoDB isn't connected", async () => {
    const res = await request(app).get("/api/v1/products");
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("DATABASE_UNAVAILABLE");
    expect(res.body.error.message).toMatch(/Network Access/);
  });

  it("keeps the database hint for developers: shoppers get a plain message", async () => {
    const saved = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const res = await request(app).get("/api/v1/products");
      expect(res.status).toBe(503);
      expect(res.body.error).toMatchObject({
        code: "DATABASE_UNAVAILABLE",
        message: "The shop can't reach its database right now. Please try again shortly.",
      });
    } finally {
      process.env.NODE_ENV = saved;
    }
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const res = await request(app).get("/api/v1/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
