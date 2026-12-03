
import { AppError } from "../../core/errors/app-error.js";
import { createAdminToken } from "../../core/security/admin-token.js";
import { hashPassword, verifyPassword } from "../../core/security/password.js";
import { adminRepository } from "../admins/admin.repository.js";
import type { ChangePasswordData, LoginInput } from "./auth.validation.js";

export class AuthService {
  async login(input: LoginInput) {
    const admin = await adminRepository.findByEmail(input.email);

    if (!admin || admin.status !== "ACTIVE") {
      throw AppError.unauthorized("Invalid email or password");
    }

    const passwordMatches = await verifyPassword(
      input.password,
      admin.passwordHash,
    );

    if (!passwordMatches) {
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

