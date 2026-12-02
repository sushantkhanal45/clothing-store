import { AdminApiError, adminRequest } from "./admin-api";

/** The signed-in admin, as the API returns it. */
export type AdminAccount = { id: string; name: string; email: string };

/** POST /admin/auth/login: sets the HttpOnly session cookie. A wrong password is a 401 with a message to show. */
export async function signIn(email: string, password: string): Promise<AdminAccount> {
  const { admin } = await adminRequest<{ admin: AdminAccount }>("/auth/login", {
    method: "POST",
    body: { email, password },
    allowUnauthorized: true,
  });
  return admin;
}

/** POST /admin/auth/logout: clears the session cookie. */
export async function signOut(): Promise<void> {
  await adminRequest("/auth/logout", { method: "POST", allowUnauthorized: true }).catch(() => undefined);
}

/** GET /admin/auth/me: the signed-in admin, or null when not signed in. */
export async function getCurrentAdmin(): Promise<AdminAccount | null> {
  try {
    const { admin } = await adminRequest<{ admin: AdminAccount }>("/auth/me", { allowUnauthorized: true });
    return admin;
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 401) return null;
    throw error;
  }
}
