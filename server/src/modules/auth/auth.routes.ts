
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { validate } from "../../core/middleware/validate.js";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import {
  changePassword,
  login,
  logout,
  getCurrentAdmin,
} from "./auth.controller.js";
import { changePasswordSchema, loginSchema } from "./auth.validation.js";

export const authRouter = Router();

/** 10 failed sign-ins per 15 minutes from one address. Successful sign-ins don't count toward it. */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: "TOO_MANY_REQUESTS",
        message: "Too many login attempts. Please try again later.",
      },
    });
  },
});

/** Guessing the current password from a signed-in browser left open: same limit as signing in. */
const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: "TOO_MANY_REQUESTS",
        message: "Too many password attempts. Please try again later.",
      },
    });
  },
});

authRouter.post("/login", loginLimiter, validate({ body: loginSchema }), login);

authRouter.post("/logout", logout);

authRouter.get("/me", authenticateAdmin, getCurrentAdmin);

authRouter.post("/password", authenticateAdmin, passwordLimiter, validate({ body: changePasswordSchema }), changePassword);
