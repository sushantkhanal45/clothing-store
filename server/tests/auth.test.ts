import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/core/security/password.js";

describe("Admin password security", () => {
  it("hashes a password without storing the plain text", async () => {
    const password = "TestAdmin@2026";
    const hash = await hashPassword(password);

    expect(hash).not.toBe(password);
    expect(hash).toContain("scrypt");
  });

  it("verifies the correct password", async () => {
    const password = "TestAdmin@2026";
    const hash = await hashPassword(password);

    await expect(verifyPassword(password, hash)).resolves.toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hash = await hashPassword("TestAdmin@2026");

    await expect(verifyPassword("WrongPassword@2026", hash)).resolves.toBe(false);
  });

  it("rejects an invalid password hash", async () => {
    await expect(verifyPassword("TestAdmin@2026", "invalid-hash")).resolves.toBe(false);
  });
});