
import { PASSWORD_RESET_MINUTES } from "@clothing-store/shared";
import { createHash, randomBytes } from "node:crypto";
import { env } from "../../config/env.js";
import { AppError } from "../../core/errors/app-error.js";
import { canSendMail, sendMail } from "../../core/mail/mailer.js";
import { createAdminToken } from "../../core/security/admin-token.js";
import { hashPassword, verifyPassword } from "../../core/security/password.js";
import { adminRepository } from "../admins/admin.repository.js";
import { getStoreSettings } from "../settings/settings.service.js";
import type { ChangePasswordData, LoginInput, ResetPasswordData } from "./auth.validation.js";
import { passwordResetEmail } from "./password-reset-email.js";

/** At most one reset email a minute per admin, so the form can't be used to flood their inbox. */
const RESET_EMAIL_GAP_MS = 60_000;

/** Reset links carry the token; the database keeps only this hash of it. */
const hashResetToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Where links in emails point: SITE_URL, or the first allowed browser origin (the shop). */
const siteUrl = () => (env.SITE_URL ?? env.CORS_ORIGINS[0] ?? "http://localhost:3000").replace(/\/+$/, "");

/** A hash of a random password nobody knows: what login checks against when the email isn't an admin's. */
let decoy: Promise<string> | undefined;
const decoyHash = () => (decoy ??= hashPassword(randomBytes(32).toString("base64url")));

export class AuthService {
  async login(input: LoginInput) {
    const admin = await adminRepository.findByEmail(input.email);

    // Always check a password, even for an email that isn't an admin's or a disabled account, so
    // every wrong sign-in takes as long as the others and the timing can't tell who is an admin.
    const passwordMatches = await verifyPassword(
      input.password,
      admin?.passwordHash ?? (await decoyHash()),
    );

    if (!admin || admin.status !== "ACTIVE" || !passwordMatches) {
      throw AppError.unauthorized("Invalid email or password");
    }

    const token = createAdminToken({
      id: admin._id.toString(),
      email: admin.email,
      sessionVersion: admin.sessionVersion ?? 0,
    });

    await adminRepository.updateLastLogin(admin._id.toString());

    return {
      token,
      admin: {
        id: admin._id.toString(),
        name: admin.name,
        email: admin.email,
      },
    };
  }

  /**
   * Changes the signed-in admin's password once their current one checks out. Every other
   * sign-in (other browsers, phones) ends; the returned token keeps this one signed in.
   */
  async changePassword(adminId: string, input: ChangePasswordData) {
    const admin = await adminRepository.findActiveByIdWithPassword(adminId);

    if (!admin) {
      throw AppError.unauthorized("Admin account is unavailable");
    }

    if (!(await verifyPassword(input.currentPassword, admin.passwordHash))) {
      // A field problem, like the form's own checks; not 401, which would sign the admin out.
      throw new AppError(400, "Invalid request", "VALIDATION_ERROR", [
        { path: ["currentPassword"], message: "That isn't your current password" },
      ]);
    }

    const updated = await adminRepository.updatePassword(adminId, await hashPassword(input.newPassword));

    if (!updated) {
      throw AppError.unauthorized("Admin account is unavailable");
    }

    return {
      token: createAdminToken({ id: adminId, email: updated.email, sessionVersion: updated.sessionVersion }),
      passwordChangedAt: updated.passwordChangedAt?.toISOString() ?? null,
    };
  }

  /**
   * "Forgot password": emails a link to choose a new password, if the email belongs to an active
   * admin. The answer is the same either way, so the form doesn't reveal who is an admin.
   * The link works once, for PASSWORD_RESET_MINUTES, and asking again replaces it.
   */
  async requestPasswordReset(email: string): Promise<void> {
    // Said to everyone alike (it's about the server, not the account).
    if (!canSendMail()) {
      throw new AppError(
        501,
        "Resetting a password by email isn't set up for this shop yet. Ask your developer to reset it.",
        "MAIL_NOT_SET_UP",
      );
    }

    const admin = await adminRepository.findByEmailForReset(email);
    if (!admin || admin.status !== "ACTIVE") return;

    const lastAsked = admin.passwordReset?.requestedAt?.getTime() ?? 0;
    if (Date.now() - lastAsked < RESET_EMAIL_GAP_MS) return;

    // Only the email carries the token; it goes in the link's #fragment, which browsers never send to a server.
    const token = randomBytes(32).toString("base64url");
    await adminRepository.startPasswordReset(
      admin.id,
      hashResetToken(token),
      new Date(Date.now() + PASSWORD_RESET_MINUTES * 60_000),
    );

    const { profile } = await getStoreSettings();
    try {
      await sendMail(
        passwordResetEmail({
          to: admin.email,
          name: admin.name,
          storeName: profile?.name ?? "shop",
          link: `${siteUrl()}/admin/reset-password#token=${token}`,
        }),
      );
    } catch (error) {
      // Not told to the browser: it would reveal that this email is an admin's.
      console.error("[mail] couldn't send a password reset email:", error instanceof Error ? error.message : error);
    }
  }

  /**
   * Sets a new password with the token from a reset link, then signs the admin in on this device
   * and out of every other. 400 when the link is wrong, used or expired.
   */
  async resetPassword(input: ResetPasswordData) {
    const admin = await adminRepository.resetPassword(hashResetToken(input.token), await hashPassword(input.newPassword));

    if (!admin) {
      throw new AppError(
        400,
        "This link has expired or was already used. Ask for a new one.",
        "RESET_LINK_INVALID",
      );
    }

    return {
      token: createAdminToken({ id: admin.id, email: admin.email, sessionVersion: admin.sessionVersion }),
      admin: { id: admin.id, name: admin.name, email: admin.email },
    };
  }

  async getCurrentAdmin(adminId: string) {
    const admin = await adminRepository.findActiveById(adminId);

    if (!admin) {
      throw AppError.unauthorized("Admin account is unavailable");
    }

    return {
      id: admin._id.toString(),
      name: admin.name,
      email: admin.email,
    };
  }
}

export const authService = new AuthService();

