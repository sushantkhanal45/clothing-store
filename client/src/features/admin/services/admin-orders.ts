import type { AdminOrder, AdminOrderList, ListOrdersQuery, OrderStatus } from "@clothing-store/shared";
import { adminRequest } from "./admin-api";

/** GET /admin/orders: newest first, 20 per page, with counts per status for the tabs. */
export function listOrders(query: ListOrdersQuery, signal?: AbortSignal): Promise<AdminOrderList> {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.q) params.set("q", query.q);
  if (query.page && Number(query.page) > 1) params.set("page", String(query.page));
  const search = params.size ? `?${params}` : "";
  return adminRequest<AdminOrderList>(`/orders${search}`, { signal });
}

/** GET /admin/orders/:orderNumber: one order with its history. */
export async function getOrder(orderNumber: string, signal?: AbortSignal): Promise<AdminOrder> {
  const { order } = await adminRequest<{ order: AdminOrder }>(`/orders/${encodeURIComponent(orderNumber)}`, { signal });
  return order;
}

/** PATCH /admin/orders/:orderNumber/status. A 409 means the step isn't allowed or someone else just changed it. */
export async function changeOrderStatus(orderNumber: string, status: OrderStatus, note?: string): Promise<AdminOrder> {
  const { order } = await adminRequest<{ order: AdminOrder }>(`/orders/${encodeURIComponent(orderNumber)}/status`, {
    method: "PATCH",
    body: { status, note: note?.trim() || undefined },
  });
  return order;
}
