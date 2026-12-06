import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { useTestDatabase } from "./setup-db.js";

// Admin sessions are signed with JWT_SECRET; set one before the app loads.
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-test-secret";

const { createApp } = await import("../src/app.js");
const { Admin } = await import("../src/modules/admins/admin.model.js");
const { hashPassword } = await import("../src/core/security/password.js");

useTestDatabase();
const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });
const PASSWORD = "correct horse battery staple";
const NEW_PASSWORD = "a brand new long passphrase";
const email = "owner@example.com";

let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  await Admin.deleteMany({});
  await Admin.create({ name: "Store Owner", email, passwordHash, status: "ACTIVE" });
});

async function signedIn(password = PASSWORD) {
  const agent = request.agent(app);
  expect((await agent.post("/api/v1/admin/auth/login").send({ email, password })).status).toBe(200);
  return agent;
}

const fieldsOf = (res: request.Response) => (res.body.error.details as { path: string[] }[]).map((issue) => issue.path.join("."));

describe("admin: change password", () => {
  it("is for signed-in admins only", async () => {
    const res = await request(app).post("/api/v1/admin/auth/password").send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(401);
  });

  it("changes the password, keeps this browser signed in and signs every other one out", async () => {
    const laptop = await signedIn();
    const phone = await signedIn();

    const res = await laptop.post("/api/v1/admin/auth/password").send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ message: "Password changed" });
    expect(Date.parse(res.body.passwordChangedAt)).not.toBeNaN();
    expect(res.headers["set-cookie"]?.[1]).toMatch(/^store_admin_token=[^;]+;.+HttpOnly/);

    // This browser carries on; the phone has to sign in again.
    expect((await laptop.get("/api/v1/admin/auth/me")).status).toBe(200);
    const signedOut = await phone.get("/api/v1/admin/auth/me");
    expect(signedOut.status).toBe(401);
    expect(signedOut.body.error.message).toBe("Your password was changed. Please sign in again.");

    // Only the new password works from now on.
    expect((await request(app).post("/api/v1/admin/auth/login").send({ email, password: PASSWORD })).status).toBe(401);
    expect((await (await signedIn(NEW_PASSWORD)).get("/api/v1/admin/auth/me")).status).toBe(200);
  });

  it("says when the current password is wrong, without signing the admin out", async () => {
    const agent = await signedIn();
    const res = await agent.post("/api/v1/admin/auth/password").send({ currentPassword: "not my password", newPassword: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ path: ["currentPassword"], message: "That isn't your current password" }]);
    expect((await agent.get("/api/v1/admin/auth/me")).status).toBe(200);
    // Nothing changed: the old password still signs in.
    await signedIn();
  });

  it("asks for a long enough password that differs from the current one", async () => {
    const agent = await signedIn();
    const short = await agent.post("/api/v1/admin/auth/password").send({ currentPassword: PASSWORD, newPassword: "short" });
    expect(short.status).toBe(400);
    expect(fieldsOf(short)).toEqual(["newPassword"]);

    const same = await agent.post("/api/v1/admin/auth/password").send({ currentPassword: PASSWORD, newPassword: PASSWORD });
    expect(same.status).toBe(400);
    expect(fieldsOf(same)).toEqual(["newPassword"]);

    const missing = await agent.post("/api/v1/admin/auth/password").send({ newPassword: NEW_PASSWORD });
    expect(fieldsOf(missing)).toEqual(["currentPassword"]);
  });
});
