import type { AdminSettings, UpdateAdminSettingsInput } from "@clothing-store/shared";
import { adminRequest } from "./admin-api";

/** GET /admin/settings */
export async function getAdminSettings(signal?: AbortSignal): Promise<AdminSettings> {
  const { settings } = await adminRequest<{ settings: AdminSettings }>("/settings", { signal });
  return settings;
}

/** PATCH /admin/settings: only the settings sent are changed. */
export async function updateAdminSettings(changes: UpdateAdminSettingsInput): Promise<AdminSettings> {
  const { settings } = await adminRequest<{ settings: AdminSettings }>("/settings", { method: "PATCH", body: changes });
  return settings;
}
