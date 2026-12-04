import { loginUrlFor } from "../lib/admin-paths";

/** One problem with a form field, from a 400 response (`path[0]` is the field). */
export type FieldIssue = { path: (string | number)[]; message: string };

/** Error from the admin API, with a message that's safe to show. `status` 0 means the server couldn't be reached. */
export class AdminApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details: FieldIssue[] = [],
    /** The API's error code, e.g. "CART_CHANGED". */
    public readonly code?: string,
    /** What a 409 sent along, e.g. the order lines that changed. */
    public readonly conflict?: unknown,
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

/** Browsers call the API through the storefront (/api/v1 is forwarded by next.config.ts), so the session cookie goes along. */
const ADMIN_API = "/api/v1/admin";

type RequestOptions = Omit<RequestInit, "body" | "headers"> & {
  body?: unknown;
  headers?: Record<string, string>;
  /**
   * By default a 401 (session expired or signed out elsewhere) sends the admin to sign-in and back here afterwards.
   * Sign-in itself and the session check handle 401 themselves.
   */
  allowUnauthorized?: boolean;
};

export async function adminRequest<T>(path: string, { body, allowUnauthorized, headers, ...init }: RequestOptions = {}): Promise<T> {
  const response = await send(path, {
    ...init,
    credentials: "same-origin",
    headers: { Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => null)) as ({ error?: { code?: string; message?: string; details?: unknown } } & T) | null;
  if (response.ok) return data as T;
  throw failure(response, data, allowUnauthorized);
}

/**
 * Downloads a file from the admin API (e.g. the products CSV) and saves it under the name the
 * server gives. Errors are handled as for `adminRequest`.
 */
export async function adminDownload(path: string, fallbackName: string): Promise<void> {
  const response = await send(path, { credentials: "same-origin" });
  if (!response.ok) throw failure(response, await response.json().catch(() => null));
  const blob = await response.blob();
  const name = /filename="?([^";]+)"?/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? fallbackName;
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${ADMIN_API}${path}`, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new AdminApiError(0, "Can't reach the server. Check your connection and try again.");
  }
}

/** The error for a failed response; a 401 also sends the admin to sign-in. */
function failure(response: Response, data: { error?: { code?: string; message?: string; details?: unknown } } | null, allowUnauthorized?: boolean): AdminApiError {
  if (response.status === 401 && !allowUnauthorized) {
    window.location.assign(loginUrlFor(window.location.pathname + window.location.search));
    return new AdminApiError(401, "Your session has ended. Please sign in again.");
  }
  const message =
    response.status === 503
      ? "The server can't reach the database right now. Please try again shortly."
      : (data?.error?.message ?? (response.status === 429 ? "Too many requests. Please wait a moment and try again." : "Something went wrong. Please try again."));
  const details = response.status === 400 && Array.isArray(data?.error?.details) ? (data.error.details as FieldIssue[]) : [];
  return new AdminApiError(response.status, message, details, data?.error?.code, response.status === 409 ? data?.error?.details : undefined);
}
