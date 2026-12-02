
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { validate } from "../../core/middleware/validate.js";
import { authenticateAdmin } from "../../core/middleware/authenticate-admin.js";
import {
  login,
  logout,
  getCurrentAdmin,
} from "./auth.controller.js";
import { loginSchema } from "./auth.validation.js";

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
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

authRouter.post("/login", loginLimiter, validate({ body: loginSchema }), login);

authRouter.post("/logout", logout);

authRouter.get("/me", authenticateAdmin, getCurrentAdmin);
