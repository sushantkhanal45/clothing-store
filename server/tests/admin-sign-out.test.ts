import { createHmac } from "node:crypto";
import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./setup-db.js";

// Admin sessions are signed with JWT_SECRET; set one before the app loads.
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-test-secret";

const { createApp } = await import("../src/app.js");
const { Admin } = await import("../src/modules/admins/admin.model.js");
const { hashPassword } = await import("../src/core/security/password.js");
const { verifyAdminToken } = await import("../src/core/security/admin-token.js");
const { EndedSession } = await import("../src/modules/auth/ended-session.model.js");

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });
const PASSWORD = "correct horse battery staple";
const email = "owner@example.com";

let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  await Promise.all([Admin.deleteMany({}), EndedSession.deleteMany({})]);
  await Admin.create({ name: "Store Owner", email, passwordHash, status: "ACTIVE" });
});

// The sign-in limit is per address; each sign-in here comes from its own.
let address = 40;
const signIn = () =>
  request(app).post("/api/v1/admin/auth/login").set("X-Forwarded-For", `203.0.113.${address++}`).send({ email, password: PASSWORD });

/** The sign-in a response set, as the cookie's value. */
function tokenOf(res: request.Response): string {
  const cookies = (res.headers["set-cookie"] as unknown as string[] | undefined) ?? [];
  // The other Set-Cookie clears the cookie's old /api/v1 copy.
  const token = /^store_admin_token=([^;]+);/.exec(cookies.find((cookie) => cookie.includes("Path=/;")) ?? "")?.[1];
  expect(token).toBeTruthy();
  return token!;
}

/** A request carrying this sign-in, from anywhere: a copy of the cookie works like the original. */
const withSignIn = (token: string) => ({
  me: () => request(app).get("/api/v1/admin/auth/me").set("Cookie", `store_admin_token=${token}`),
  signOut: () => request(app).post("/api/v1/admin/auth/logout").set("Cookie", `store_admin_token=${token}`),
});

/** The same sign-in as made before sign-ins had their own id: no `sid`, signed as the API signs. */
function withoutId(token: string): string {
  const [header, payload] = token.split(".");
  const claims = JSON.parse(Buffer.from(payload!, "base64url").toString("utf8")) as Record<string, unknown>;
  delete claims.sid;
  const unsigned = `${header}.${Buffer.from(JSON.stringify(claims)).toString("base64url")}`;
  return `${unsigned}.${createHmac("sha256", process.env.JWT_SECRET!).update(unsigned).digest("base64url")}`;
}

describe("admin sign-out", () => {
  it("ends that sign-in everywhere, a copy of its cookie included, while other sign-ins carry on", async () => {
    const laptop = request.agent(app);
    const signedIn = await laptop.post("/api/v1/admin/auth/login").set("X-Forwarded-For", "203.0.113.30").send({ email, password: PASSWORD });
    const copy = withSignIn(tokenOf(signedIn));
    const phone = withSignIn(tokenOf(await signIn()));
    expect((await copy.me()).status).toBe(200);

    expect((await laptop.post("/api/v1/admin/auth/logout")).status).toBe(200);

    const refused = await copy.me();
    expect(refused.status).toBe(401);
    expect(refused.body.error.message).toBe("You signed out. Please sign in again.");
    expect((await phone.me()).status).toBe(200);

    // Admin changes are refused too, not just this check.
    expect((await request(app).get("/api/v1/admin/settings").set("Cookie", `store_admin_token=${tokenOf(signedIn)}`)).status).toBe(401);
  });

  it("keeps the record only until the sign-in would have run out", async () => {
    const token = tokenOf(await signIn());
    await withSignIn(token).signOut();
    await withSignIn(token).signOut();

    const { sid, exp } = verifyAdminToken(token)!;
    const records = await EndedSession.find().lean();
    expect(records).toEqual([{ _id: sid, until: new Date(exp * 1000) }]);
    // MongoDB deletes it after then.
    expect(EndedSession.schema.indexes()).toContainEqual([{ until: 1 }, expect.objectContaining({ expireAfterSeconds: 0 })]);
  });

  it("signs a new sign-in in as usual after signing out", async () => {
    const first = withSignIn(tokenOf(await signIn()));
    await first.signOut();
    expect((await withSignIn(tokenOf(await signIn())).me()).status).toBe(200);
    expect((await first.me()).status).toBe(401);
  });

  it("clears the cookie for a sign-in from before sign-ins had an id, or a made-up one, and records nothing", async () => {
    const old = withSignIn(withoutId(tokenOf(await signIn())));
    expect((await old.me()).status).toBe(200);

    for (const res of [await old.signOut(), await withSignIn("made.up.cookie").signOut()]) {
      expect(res.status).toBe(200);
      expect(res.headers["set-cookie"]?.[0]).toMatch(/^store_admin_token=; Path=\/; Expires=Thu, 01 Jan 1970/);
    }
    expect(await EndedSession.countDocuments()).toBe(0);
  });

  it("still signs the browser out when the sign-out can't be recorded, and says so in the log", async () => {
    const token = tokenOf(await signIn());
    const record = vi.spyOn(EndedSession, "updateOne").mockRejectedValueOnce(new Error("connection lost"));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await withSignIn(token).signOut();
    expect(res.status).toBe(200);
    expect(res.headers["set-cookie"]?.[0]).toMatch(/^store_admin_token=; Path=\/; Expires=Thu, 01 Jan 1970/);
    expect(errors).toHaveBeenCalledWith(expect.stringContaining("couldn't record a sign-out"), expect.any(Error));

    record.mockRestore();
    errors.mockRestore();
  });
});
