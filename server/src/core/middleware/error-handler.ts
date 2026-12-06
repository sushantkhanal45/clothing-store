import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { stopPublicCaching } from "../cache/public-cache.js";
import { AppError } from "../errors/app-error.js";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  stopPublicCaching(res);

  // Name check too: zod can be loaded by more than one package (server and shared).
  if (error instanceof ZodError || (error as Error | null)?.name === "ZodError") {
    res.status(400).json({
      error: { code: "VALIDATION_ERROR", message: "Invalid request", details: (error as ZodError).issues },
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: { code: error.code, message: error.message, details: error.details },
    });
    return;
  }

  // The body parser's own errors (body too large, JSON that doesn't parse) carry a 4xx status.
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === "number" && status >= 400 && status < 500) {
    const tooLarge = status === 413;
    res.status(status).json({
      error: { code: tooLarge ? "PAYLOAD_TOO_LARGE" : "BAD_REQUEST", message: tooLarge ? "That's too much data to send at once." : "The request couldn't be read." },
    });
    return;
  }

  console.error("[unhandled]", error);
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong" } });
};
