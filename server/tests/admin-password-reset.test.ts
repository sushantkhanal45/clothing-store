import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./setup-db.js";

// Admin sessions are signed with JWT_SECRET; set one before the app loads.
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-test-secret";

const { createApp } = await import("../src/app.js");
const { Admin } = await import("../src/modules/admins/admin.model.js");
const { hashPassword } = await import("../src/core/security/password.js");
const { testOutbox } = await import("../src/core/mail/mailer.js");
const { adminRepository } = await import("../src/modules/admins/admin.repository.js");
const { resetRequestsSettled } = await import("../src/modules/auth/auth.service.js");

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
  testOutbox.length = 0;
  await Admin.deleteMany({});
  await Admin.create({ name: "Store Owner", email, passwordHash, status: "ACTIVE" });
});

const askForLink = (address: string) => request(app).post("/api/v1/admin/auth/forgot-password").send({ email: address });
/** "Forgot password", then waits for what happens after the answer (looking up, the email). */
async function forgot(address: string) {
  const res = await askForLink(address);
  await resetRequestsSettled();
  return res;
}
const reset = (token: string, newPassword = NEW_PASSWORD) =>
  request(app).post("/api/v1/admin/auth/reset-password").send({ token, newPassword });
const signIn = (password: string) => request(app).post("/api/v1/admin/auth/login").send({ email, password });

/** The token from the link in the last email sent. */
function emailedToken(): string {
  const mail = testOutbox.at(-1)!;
  const match = /\/admin\/reset-password#token=([\w-]{43})/.exec(mail.text);
  expect(match).not.toBeNull();
  return match![1]!;
}

describe("admin: forgotten password", () => {
  it("emails a reset link to an admin, and answers the same for anyone else", async () => {
    const known = await forgot("  Owner@Example.com ");
    const unknown = await forgot("someone@example.com");

    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(unknown.body).toEqual(known.body);

    expect(testOutbox).toHaveLength(1);
    expect(testOutbox[0]).toMatchObject({ to: email, subject: "Reset your shop admin password" });
    expect(testOutbox[0]!.text).toContain("http://localhost:3000/admin/reset-password#token=");
    expect(testOutbox[0]!.html).toContain("Choose a new password");

    // Only the token's hash is kept.
    const saved = await Admin.findOne({ email }).select("+passwordReset").lean();
    expect(saved!.passwordReset!.tokenHash).toMatch(/^[a-f\d]{64}$/);
    expect(saved!.passwordReset!.tokenHash).not.toContain(emailedToken());
  });

  it("sends nothing to a disabled admin, and at most one email a minute", async () => {
    await forgot(email);
    await forgot(email);
    expect(testOutbox).toHaveLength(1);

    await Admin.updateOne({ email }, { status: "DISABLED", passwordReset: null });
    expect((await forgot(email)).status).toBe(200);
    expect(testOutbox).toHaveLength(1);
  });

  it("answers before looking the email up, so an admin's email takes no longer than anyone else's", async () => {
    let finishLookUp!: () => void;
    const held = new Promise<void>((resolve) => (finishLookUp = resolve));
    const lookUp = adminRepository.findByEmailForReset.bind(adminRepository);
    const lookUps = vi.spyOn(adminRepository, "findByEmailForReset").mockImplementation(async (address) => {
      await held;
      return lookUp(address);
    });

    const res = await askForLink(email);
    expect(res.status).toBe(200);
    expect(lookUps).toHaveBeenCalledWith(email);
    expect(testOutbox).toHaveLength(0);

    finishLookUp();
    await resetRequestsSettled();
    expect(testOutbox).toHaveLength(1);
    lookUps.mockRestore();
  });

  it("sends one email when asked twice at the same moment", async () => {
    const answers = await Promise.all([askForLink(email), askForLink(email), askForLink(email)]);
    expect(answers.map((res) => res.status)).toEqual([200, 200, 200]);
    await resetRequestsSettled();
    expect(testOutbox).toHaveLength(1);
  });

  it("sets the new password from the link, signs this browser in and every other one out", async () => {
    const phone = request.agent(app);
    expect((await phone.post("/api/v1/admin/auth/login").send({ email, password: PASSWORD })).status).toBe(200);

    await forgot(email);
    const browser = request.agent(app);
    const res = await browser.post("/api/v1/admin/auth/reset-password").send({ token: emailedToken(), newPassword: NEW_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.admin).toMatchObject({ name: "Store Owner", email });
    expect(res.headers["set-cookie"]?.[1]).toMatch(/^store_admin_token=[^;]+;.+HttpOnly/);
    expect((await browser.get("/api/v1/admin/auth/me")).status).toBe(200);
    expect((await phone.get("/api/v1/admin/auth/me")).status).toBe(401);

    expect((await signIn(PASSWORD)).status).toBe(401);
    expect((await signIn(NEW_PASSWORD)).status).toBe(200);
  });

  it("refuses a link that was used, replaced, expired or made up", async () => {
    await forgot(email);
    const used = emailedToken();
    expect((await reset(used)).status).toBe(200);
    const again = await reset(used, "yet another long passphrase");
    expect(again.status).toBe(400);
    expect(again.body.error).toMatchObject({ code: "RESET_LINK_INVALID", message: "This link has expired or was already used. Ask for a new one." });

    // Asking again replaces the earlier link.
    await Admin.updateOne({ email }, { passwordReset: null });
    await forgot(email);
    const first = emailedToken();
    await Admin.updateOne({ email }, { "passwordReset.requestedAt": new Date(Date.now() - 120_000) });
    await forgot(email);
    expect((await reset(first)).body.error.code).toBe("RESET_LINK_INVALID");

    // Links stop working after 30 minutes.
    const latest = emailedToken();
    await Admin.updateOne({ email }, { "passwordReset.expiresAt": new Date(Date.now() - 1000) });
    expect((await reset(latest)).body.error.code).toBe("RESET_LINK_INVALID");

    expect((await reset("x".repeat(43))).status).toBe(400);
    expect((await signIn(NEW_PASSWORD)).status).toBe(200);
  });

  it("stops an earlier link working once the password is changed while signed in", async () => {
    await forgot(email);
    const link = emailedToken();

    const admin = request.agent(app);
    expect((await admin.post("/api/v1/admin/auth/login").send({ email, password: PASSWORD })).status).toBe(200);
    const changed = await admin.post("/api/v1/admin/auth/password").send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(changed.status).toBe(200);

    expect((await reset(link, "yet another long passphrase")).body.error.code).toBe("RESET_LINK_INVALID");
    expect((await signIn(NEW_PASSWORD)).status).toBe(200);
  });

  it("checks the input", async () => {
    expect((await forgot("not an email")).status).toBe(400);

    await forgot(email);
    const short = await reset(emailedToken(), "too short");
    expect(short.status).toBe(400);
    expect(short.body.error.details[0]).toMatchObject({ path: ["newPassword"], message: "Use at least 12 characters" });

    expect((await reset("short-token")).status).toBe(400);
    // The link still works after those mistakes.
    expect((await reset(emailedToken())).status).toBe(200);
  });
});
