"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ADMIN_ROUTES } from "@/constants/routes";
import { loginUrlFor } from "../lib/admin-paths";
import { getCurrentAdmin, signOut, type AdminAccount } from "../services/admin-auth";

type AdminSession = { admin: AdminAccount; signOut: () => Promise<void> };
const SessionContext = createContext<AdminSession | null>(null);

/** The signed-in admin (use inside the admin panel). */
export function useAdminSession(): AdminSession {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useAdminSession must be used inside <AdminSessionGate>");
  return session;
}

/**
 * Shows admin pages only to a signed-in admin (GET /admin/auth/me); anyone else goes to
 * the sign-in page, which brings them back here afterwards. This decides what the browser
 * shows; the API itself must still check the session on every admin request.
 */
export function AdminSessionGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<{ status: "checking" } | { status: "ok"; admin: AdminAccount } | { status: "error"; message: string }>({
    status: "checking",
  });

  useEffect(() => {
    let cancelled = false;
    getCurrentAdmin()
      .then((admin) => {
        if (cancelled) return;
        if (admin) setState({ status: "ok", admin });
        else router.replace(loginUrlFor(window.location.pathname + window.location.search));
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: "error", message: error instanceof Error ? error.message : "Couldn't check your session." });
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (state.status === "error") {
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div>
          <p className="font-semibold">Couldn&apos;t open the admin</p>
          <p className="mt-1 text-sm text-muted-foreground">{state.message}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-4 text-sm font-semibold underline underline-offset-4">
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (state.status === "checking") {
    return (
      <div className="grid min-h-dvh place-items-center text-sm text-muted-foreground" aria-busy="true">
        Checking your session…
      </div>
    );
  }

  const session: AdminSession = {
    admin: state.admin,
    signOut: async () => {
      await signOut();
      router.replace(ADMIN_ROUTES.login);
    },
  };
  return <SessionContext value={session}>{children}</SessionContext>;
}
