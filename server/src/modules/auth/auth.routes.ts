
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { MongoRateLimitStore } from "../../core/security/rate-limit-store.js";
import { validate } from "../../core/middleware/validate.js";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import {
  changePassword,
  forgotPassword,
  login,
  logout,
  getCurrentAdmin,
  resetPassword,
} from "./auth.controller.js";
import { changePasswordSchema, forgotPasswordSchema, loginSchema, resetPasswordSchema } from "./auth.validation.js";

export const authRouter = Router();

/** 10 failed sign-ins per 15 minutes from one address. Successful sign-ins don't count toward it. */
const loginLimiter = rateLimit({
  store: new MongoRateLimitStore("login"),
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
  store: new MongoRateLimitStore("password-change"),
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

/** Reset emails: 5 requests per 15 minutes from one address (each admin also gets one a minute at most). */
const forgotLimiter = rateLimit({
  store: new MongoRateLimitStore("password-forgot"),
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1_000 : 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: "TOO_MANY_REQUESTS",
        message: "Too many requests. Please wait 15 minutes and try again.",
      },
    });
  },
});

/** Guessing reset links: 10 failed tries per 15 minutes from one address. */
const resetLimiter = rateLimit({
  store: new MongoRateLimitStore("password-reset"),
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1_000 : 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: "TOO_MANY_REQUESTS",
        message: "Too many tries. Please wait 15 minutes, then ask for a new link.",
      },
    });
  },
});

authRouter.post("/login", loginLimiter, validate({ body: loginSchema }), login);

authRouter.post("/forgot-password", forgotLimiter, validate({ body: forgotPasswordSchema }), forgotPassword);

authRouter.post("/reset-password", resetLimiter, validate({ body: resetPasswordSchema }), resetPassword);

authRouter.post("/logout", logout);

authRouter.get("/me", authenticateAdmin, getCurrentAdmin);

authRouter.post("/password", authenticateAdmin, passwordLimiter, validate({ body: changePasswordSchema }), changePassword);
