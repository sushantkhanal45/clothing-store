import type { AdminDashboard, DashboardRange } from "@clothing-store/shared";
import { adminRequest } from "./admin-api";

/** GET /admin/dashboard: sales for the last 7 or 30 days, orders waiting, stock running low. */
export function getDashboard(range: DashboardRange, signal?: AbortSignal): Promise<AdminDashboard> {
  return adminRequest<AdminDashboard>(`/dashboard?range=${range}`, { signal });
}
