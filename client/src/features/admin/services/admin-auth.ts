import { ADMIN_ROUTES } from "@/constants/routes";

/** The signed-in admin, as the API returns it. */
export type AdminAccount = { id: string; name: string; email: string };

/** Error from the admin API, with a message that's safe to show. */
export class AdminAuthError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "AdminAuthError";
  }
}

/** Browsers call the API through the storefront (/api/v1 is forwarded by next.config.ts). */
const AUTH_API = "/api/v1/admin/auth";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${AUTH_API}${path}`, {
      ...init,
      credentials: "same-origin",
      headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}) },
    });
  } catch {
    throw new AdminAuthError(0, "Can't reach the server. Check your connection and try again.");
  }
  const body = (await response.json().catch(() => null)) as ({ error?: { message?: string } } & T) | null;
  if (!response.ok) {
    const message =
      response.status === 429
        ? (body?.error?.message ?? "Too many sign-in attempts. Please wait a few minutes and try again.")
        : response.status === 503
          ? "The server can't reach the database right now. Please try again shortly."
          : (body?.error?.message ?? "Something went wrong. Please try again.");
    throw new AdminAuthError(response.status, message);
  }
  return body as T;
}

/** POST /admin/auth/login: sets the HttpOnly session cookie. */
export async function signIn(email: string, password: string): Promise<AdminAccount> {
  const { admin } = await call<{ admin: AdminAccount }>("/login", { method: "POST", body: JSON.stringify({ email, password }) });
  return admin;
}

/** POST /admin/auth/logout: clears the session cookie. */
export async function signOut(): Promise<void> {
  await call("/logout", { method: "POST" }).catch(() => undefined);
}

/** GET /admin/auth/me: the signed-in admin, or null when not signed in. */
export async function getCurrentAdmin(): Promise<AdminAccount | null> {
  try {
    const { admin } = await call<{ admin: AdminAccount }>("/me");
    return admin;
  } catch (error) {
    if (error instanceof AdminAuthError && error.status === 401) return null;
    throw error;
  }
}

/** After signing in, go back to the admin page they wanted, never to another site or the shop. */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/admin") || next.startsWith("//") || next.startsWith(ADMIN_ROUTES.login)) return ADMIN_ROUTES.dashboard;
  return next;
}

export function loginUrlFor(path: string): string {
  return path === ADMIN_ROUTES.dashboard ? ADMIN_ROUTES.login : `${ADMIN_ROUTES.login}?next=${encodeURIComponent(path)}`;
}
