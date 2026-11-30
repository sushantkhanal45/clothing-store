/** Operational error with an HTTP status. Thrown from services, rendered by the error middleware. */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code: string = "APP_ERROR",
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }

  static badRequest(message: string, details?: unknown) {
    return new AppError(400, message, "BAD_REQUEST", details);
  }
  static unauthorized(message = "Authentication required") {
    return new AppError(401, message, "UNAUTHORIZED");
  }
  static forbidden(message = "You do not have access to this resource") {
    return new AppError(403, message, "FORBIDDEN");
  }
  static notFound(message = "Resource not found") {
    return new AppError(404, message, "NOT_FOUND");
  }
  static conflict(message: string, details?: unknown) {
    return new AppError(409, message, "CONFLICT", details);
  }
}
