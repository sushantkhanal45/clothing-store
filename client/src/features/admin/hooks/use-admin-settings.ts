"use client";

import type { AdminSettings } from "@clothing-store/shared";
import { useEffect, useState } from "react";
import { AdminApiError } from "../services/admin-api";
import { getAdminSettings } from "../services/admin-settings";

export type AdminSettingsLoad = { status: "loading" } | { status: "ready"; settings: AdminSettings } | { status: "error"; message: string };

/** Loads the admin settings (GET /admin/settings). `setSettings` takes the settings a save returned. */
export function useAdminSettings() {
  const [load, setLoad] = useState<AdminSettingsLoad>({ status: "loading" });
  const [reloads, setReloads] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getAdminSettings(controller.signal)
      .then((settings) => setLoad({ status: "ready", settings }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoad({ status: "error", message: error instanceof AdminApiError ? error.message : "Couldn't load the settings." });
      });
    return () => controller.abort();
  }, [reloads]);
  return {
    load,
    setSettings: (settings: AdminSettings) => setLoad({ status: "ready", settings }),
    reload: () => {
      setLoad({ status: "loading" });
      setReloads((n) => n + 1);
    },
  };
}
