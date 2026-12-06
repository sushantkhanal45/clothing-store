import request from "supertest";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./setup-db.js";

// Admin sessions are signed with JWT_SECRET; set one before the app loads.
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-test-secret";

const { createApp } = await import("../src/app.js");
const { Admin } = await import("../src/modules/admins/admin.model.js");
const { hashPassword } = await import("../src/core/security/password.js");
const { MongoRateLimitStore } = await import("../src/core/security/rate-limit-store.js");

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });
const PASSWORD = "correct horse battery staple";
const email = "owner@example.com";

let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  await Admin.deleteMany({});
  await Admin.create({ name: "Store Owner", email, passwordHash, status: "ACTIVE" });
});

// The attempt limit is per address; the app trusts one proxy, so each test signs in from its own.
const signIn = (from: string, password: string) =>
  request(app).post("/api/v1/admin/auth/login").set("X-Forwarded-For", from).send({ email, password });

/** The Set-Cookie header that signs in (the other one clears the cookie's old /api/v1 copy). */
const cookieOf = (res: request.Response) => String((res.headers["set-cookie"] as unknown as string[] | undefined)?.find((cookie) => cookie.includes("Path=/;")) ?? "");

/** The sign-in limit's count for an address, as kept in MongoDB. */
const loginLimit = new MongoRateLimitStore("login");
const triesCounted = async (from: string) => (await loginLimit.get(from))?.totalHits ?? 0;

/**
 * Signs in with the right password, and waits until the limit has taken that try back. The limit
 * counts every try first and takes a successful one back only after the answer is sent, as a
 * separate database write: without waiting, the next sign-in could be counted before that lands.
 */
async function signInCorrectly(from: string) {
  const before = await triesCounted(from);
  const res = await signIn(from, PASSWORD);
  await vi.waitFor(async () => expect(await triesCounted(from)).toBe(before));
  return res;
}

describe("admin sign-in: attempt limit", () => {
  it("doesn't count successful sign-ins", async () => {
    for (let i = 0; i < 12; i++) {
      expect((await signInCorrectly("203.0.113.1")).status).toBe(200);
    }
  });

  it("stops an address after 10 wrong passwords, counting only the wrong ones", async () => {
    const from = "203.0.113.2";
    for (let i = 0; i < 9; i++) expect((await signIn(from, "not the password")).status).toBe(401);
    expect(await triesCounted(from)).toBe(9);
    // Signing in correctly in between doesn't use up attempts...
    for (let i = 0; i < 3; i++) expect((await signInCorrectly(from)).status).toBe(200);
    // ...and it doesn't reset them either: this is the 10th wrong one.
    expect((await signIn(from, "not the password")).status).toBe(401);

    const blocked = await signIn(from, PASSWORD);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toEqual({ code: "TOO_MANY_REQUESTS", message: "Too many login attempts. Please try again later." });

    // Another address isn't affected.
    expect((await signIn("203.0.113.3", PASSWORD)).status).toBe(200);
  });
});

describe("admin sign-in: cookie lifetime", () => {
  const original = process.env.JWT_EXPIRES_IN;
  afterEach(() => {
    if (original === undefined) delete process.env.JWT_EXPIRES_IN;
    else process.env.JWT_EXPIRES_IN = original;
  });

  const tokenLifetime = (res: request.Response) => {
    const token = /store_admin_token=([^;]+)/.exec(cookieOf(res))![1]!;
    const payload = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString("utf8")) as { iat: number; exp: number };
    return payload.exp - payload.iat;
  };

  it("lasts as long as the sign-in: 1 day by default", async () => {
    delete process.env.JWT_EXPIRES_IN;
    const res = await signIn("203.0.113.10", PASSWORD);
    expect(res.status).toBe(200);
    expect(cookieOf(res)).toMatch(/Max-Age=86400;/);
    expect(tokenLifetime(res)).toBe(86_400);
  });

  it("follows JWT_EXPIRES_IN instead of a fixed 24 hours", async () => {
    process.env.JWT_EXPIRES_IN = "12h";
    const res = await signIn("203.0.113.11", PASSWORD);
    expect(cookieOf(res)).toMatch(/Max-Age=43200;/);
    expect(tokenLifetime(res)).toBe(43_200);
    expect(cookieOf(res)).toMatch(/HttpOnly/);
    expect(cookieOf(res)).toMatch(/SameSite=Strict/);
    // The whole site, so the shop's server can tell the admin's cache refreshes from anyone else's.
    expect(cookieOf(res)).toMatch(/Path=\/;/);
    // The cookie from before, at /api/v1, is cleared: the API would read that one first.
    expect(res.headers["set-cookie"]?.[0]).toMatch(/^store_admin_token=; Path=\/api\/v1; Expires=Thu, 01 Jan 1970/);
  });

  it("is renewed with the same lifetime after a password change, and cleared on sign-out", async () => {
    process.env.JWT_EXPIRES_IN = "30m";
    const agent = request.agent(app);
    expect((await agent.post("/api/v1/admin/auth/login").set("X-Forwarded-For", "203.0.113.12").send({ email, password: PASSWORD })).status).toBe(200);

    const changed = await agent.post("/api/v1/admin/auth/password").send({ currentPassword: PASSWORD, newPassword: "another long passphrase" });
    expect(changed.status).toBe(200);
    expect(cookieOf(changed)).toMatch(/Max-Age=1800;/);

    const out = await agent.post("/api/v1/admin/auth/logout");
    expect(out.headers["set-cookie"]).toEqual([
      expect.stringMatching(/^store_admin_token=; Path=\/; Expires=Thu, 01 Jan 1970/),
      expect.stringMatching(/^store_admin_token=; Path=\/api\/v1; Expires=Thu, 01 Jan 1970/),
    ]);
    expect((await agent.get("/api/v1/admin/auth/me")).status).toBe(401);
  });
});

describe("admin sign-in: clocks", () => {
  it("accepts a token from a server whose clock is up to a minute ahead, not more", async () => {
    const { createAdminToken, verifyAdminToken } = await import("../src/core/security/admin-token.js");
    const admin = { id: "65f000000000000000000001", email, sessionVersion: 0 };
    const madeAhead = (seconds: number) => {
      const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now() + seconds * 1000);
      try {
        return createAdminToken(admin);
      } finally {
        clock.mockRestore();
      }
    };

    expect(verifyAdminToken(madeAhead(30))?.sub).toBe(admin.id);
    expect(verifyAdminToken(madeAhead(120))).toBeNull();
  });
});

describe("admin sign-in: the example secret", () => {
  it("is refused in production, with the reason, while a secret of the shop's own works", async () => {
    const saved = { env: process.env.NODE_ENV, secret: process.env.JWT_SECRET };
    process.env.NODE_ENV = "production";
    try {
      process.env.JWT_SECRET = "change-me-to-a-long-random-string-of-at-least-32-chars";
      const refused = await signIn("203.0.113.20", PASSWORD);
      expect(refused.status).toBe(503);
      expect(refused.body.error.code).toBe("JWT_SECRET_IS_EXAMPLE");
      expect(refused.headers["set-cookie"]).toBeUndefined();

      process.env.JWT_SECRET = saved.secret;
      expect((await signIn("203.0.113.21", PASSWORD)).status).toBe(200);
    } finally {
      process.env.NODE_ENV = saved.env;
      process.env.JWT_SECRET = saved.secret;
    }
  });
});
