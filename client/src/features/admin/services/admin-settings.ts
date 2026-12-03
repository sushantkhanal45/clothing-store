import type { AdminSettings, ChangePasswordInput, UpdateAdminSettingsInput } from "@clothing-store/shared";
import { adminRequest } from "./admin-api";

/** POST /admin/auth/password: other devices are signed out; this one stays signed in. */
export async function changePassword(input: ChangePasswordInput): Promise<{ passwordChangedAt: string | null }> {
  return adminRequest<{ passwordChangedAt: string | null }>("/auth/password", { method: "POST", body: input });
}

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
