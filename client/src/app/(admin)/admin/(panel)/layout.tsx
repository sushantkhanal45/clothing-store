import { AdminShell } from "@/components/admin/shell";
import { AdminSessionGate } from "@/features/admin/session/admin-session";

/** Every admin page except sign-in: only for a signed-in admin. */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminSessionGate>
      <AdminShell>{children}</AdminShell>
    </AdminSessionGate>
  );
}
