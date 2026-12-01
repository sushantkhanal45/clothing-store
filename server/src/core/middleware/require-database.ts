import type { RequestHandler } from "express";
import { isDatabaseConnected } from "../../config/database.js";
import { AppError } from "../errors/app-error.js";

/** Answers 503 straight away when MongoDB isn't connected, instead of hanging until a timeout. */
export const requireDatabase: RequestHandler = (_req, _res, next) => {
  if (isDatabaseConnected()) return next();
  next(
    new AppError(
      503,
      "The API is running but isn't connected to the database yet. Check the server log (for Atlas, allow this computer's IP under Network Access).",
      "DATABASE_UNAVAILABLE",
    ),
  );
};
