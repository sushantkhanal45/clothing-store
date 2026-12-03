
import type { RequestHandler } from "express";
import { env } from "../../config/env.js";
import { authService } from "./auth.service.js";
import type { ChangePasswordData, LoginInput } from "./auth.validation.js";

const COOKIE_NAME = "store_admin_token";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/api/v1",
  maxAge: 24 * 60 * 60 * 1000,
};

const CLEAR_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/api/v1",
};

export const login: RequestHandler = async (req, res, next) => {
  try {
    const input = res.locals.validated.body as LoginInput;
    const result = await authService.login(input);

    res.cookie(COOKIE_NAME, result.token, COOKIE_OPTIONS);

    res.status(200).json({
      message: "Login successful",
      admin: result.admin,
    });
  } catch (error) {
    next(error);
  }
};

/** Changes the password, signs out every other device, and renews this device's sign-in. */
export const changePassword: RequestHandler = async (_req, res, next) => {
  try {
    const input = res.locals.validated.body as ChangePasswordData;
    const result = await authService.changePassword(res.locals.admin!.id, input);

    res.cookie(COOKIE_NAME, result.token, COOKIE_OPTIONS);

    res.status(200).json({
      message: "Password changed",
      passwordChangedAt: result.passwordChangedAt,
    });
  } catch (error) {
    next(error);
  }
};

export const logout: RequestHandler = (_req, res) => {
  res.clearCookie(COOKIE_NAME, CLEAR_COOKIE_OPTIONS);

  res.status(200).json({
    message: "Logout successful",
  });
};

export const getCurrentAdmin: RequestHandler = (_req, res) => {
  res.status(200).json({
    admin: res.locals.admin,
  });
};
