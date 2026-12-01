import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });

describe("GET /api/v1/health", () => {
  it("responds with service status", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.database).toBe("disconnected");
  });

  it("answers database routes with a clear 503 while MongoDB isn't connected", async () => {
    const res = await request(app).get("/api/v1/products");
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("DATABASE_UNAVAILABLE");
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const res = await request(app).get("/api/v1/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
