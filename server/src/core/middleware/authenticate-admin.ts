
import type { RequestHandler } from "express";
import { adminRepository } from "../../modules/admins/admin.repository.js";
import { verifyAdminToken } from "../security/admin-token.js";
import { AppError } from "../errors/app-error.js";

export interface AuthenticatedAdmin {
  id: string;
  name: string;
  email: string;
}

declare global {
  namespace Express {
    interface Locals {
      admin?: AuthenticatedAdmin;
    }
  }
}

export const authenticateAdmin: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const token = req.cookies?.store_admin_token;

    if (typeof token !== "string" || !token) {
      throw AppError.unauthorized("Please log in to continue");
    }

    const payload = verifyAdminToken(token);

    if (!payload) {
      throw AppError.unauthorized("Your session is invalid or expired");
    }

    const admin = await adminRepository.findActiveById(payload.sub);

    if (!admin) {
      throw AppError.unauthorized("Admin account is unavailable");
    }

    res.locals.admin = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
    };

    next();
  } catch (error) {
    next(error);
  }
};
