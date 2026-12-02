import { ADMIN_ROUTES } from "@/constants/routes";

/** After signing in, go back to the admin page they wanted, never to another site or the shop. */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/admin") || next.startsWith("//") || next.startsWith(ADMIN_ROUTES.login)) return ADMIN_ROUTES.dashboard;
  return next;
}

export function loginUrlFor(path: string): string {
  return path === ADMIN_ROUTES.dashboard ? ADMIN_ROUTES.login : `${ADMIN_ROUTES.login}?next=${encodeURIComponent(path)}`;
}
