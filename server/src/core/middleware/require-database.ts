import type { RequestHandler } from "express";
import { waitForDatabase } from "../../config/database.js";
import { AppError } from "../errors/app-error.js";

/** How long a request waits for a dropped connection to come back before answering 503. */
const RECONNECT_WAIT_MS = 5_000;

/**
 * Answers 503 when MongoDB isn't connected, instead of hanging until a timeout. A connection that
 * dropped (as on Vercel after the API sat idle) gets a few seconds to come back first.
 */
export const requireDatabase: RequestHandler = (_req, _res, next) => {
  void waitForDatabase(RECONNECT_WAIT_MS).then((connected) => {
    if (connected) return next();
    // The hint about Atlas's IP list is for a developer's computer; shoppers get a plain message.
    const message =
      process.env.NODE_ENV === "production"
        ? "The shop can't reach its database right now. Please try again shortly."
        : "The API is running but isn't connected to the database yet. Check the server log (for Atlas, allow this computer's IP under Network Access).";
    next(new AppError(503, message, "DATABASE_UNAVAILABLE"));
  });
};
