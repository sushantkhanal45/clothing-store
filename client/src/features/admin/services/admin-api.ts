import { loginUrlFor } from "../lib/admin-paths";

/** One problem with a form field, from a 400 response (`path[0]` is the field). */
export type FieldIssue = { path: (string | number)[]; message: string };

/** Error from the admin API, with a message that's safe to show. `status` 0 means the server couldn't be reached. */
export class AdminApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details: FieldIssue[] = [],
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

/** Browsers call the API through the storefront (/api/v1 is forwarded by next.config.ts), so the session cookie goes along. */
const ADMIN_API = "/api/v1/admin";

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  /**
   * By default a 401 (session expired or signed out elsewhere) sends the admin to sign-in and back here afterwards.
   * Sign-in itself and the session check handle 401 themselves.
   */
  allowUnauthorized?: boolean;
};

export async function adminRequest<T>(path: string, { body, allowUnauthorized, ...init }: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${ADMIN_API}${path}`, {
      ...init,
      credentials: "same-origin",
      headers: { Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new AdminApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  const data = (await response.json().catch(() => null)) as ({ error?: { message?: string; details?: unknown } } & T) | null;
  if (response.ok) return data as T;

  if (response.status === 401 && !allowUnauthorized) {
    window.location.assign(loginUrlFor(window.location.pathname + window.location.search));
    throw new AdminApiError(401, "Your session has ended. Please sign in again.");
  }
  const message =
    response.status === 503
      ? "The server can't reach the database right now. Please try again shortly."
      : (data?.error?.message ?? (response.status === 429 ? "Too many requests. Please wait a moment and try again." : "Something went wrong. Please try again."));
  const details = response.status === 400 && Array.isArray(data?.error?.details) ? (data.error.details as FieldIssue[]) : [];
  throw new AdminApiError(response.status, message, details);
}
