
import { AppError } from "../../core/errors/app-error.js";
import { createAdminToken } from "../../core/security/admin-token.js";
import { verifyPassword } from "../../core/security/password.js";
import { adminRepository } from "../admins/admin.repository.js";
import type { LoginInput } from "./auth.validation.js";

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

