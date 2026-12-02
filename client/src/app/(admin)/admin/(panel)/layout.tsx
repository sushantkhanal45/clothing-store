import { AdminShell } from "@/components/admin/shell";
import { AdminSessionGate } from "@/features/admin/session/admin-session";

/**
 * Admin pages are only shown after the browser confirms the session (GET /admin/auth/me),
 * so they can't be prerendered and opening one waits for that check. `instant = false` here
 * lets navigation into the panel wait; each page also sets it, because Next still validates
 * pages under this layout and would otherwise report them as "dropped" (never rendered).
 */
export const instant = false;

/** Every admin page except sign-in: only for a signed-in admin. */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminSessionGate>
      <AdminShell>{children}</AdminShell>
    </AdminSessionGate>
  );
}
