import {
  IDEMPOTENCY_HEADER,
  type AdminOrder,
  type AdminOrderList,
  type CreateAdminOrderInput,
  type ListOrdersQuery,
  type OrderStatus,
  type OrderStatusChangeResult,
} from "@clothing-store/shared";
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

/**
 * PATCH /admin/orders/:orderNumber/status. A 409 means the step isn't allowed or someone else just
 * changed it. After a cancel, `stockNotReturned` lists the lines whose product or size was removed.
 */
export async function changeOrderStatus(orderNumber: string, status: OrderStatus, note?: string): Promise<OrderStatusChangeResult> {
  return adminRequest<OrderStatusChangeResult>(`/orders/${encodeURIComponent(orderNumber)}/status`, {
    method: "PATCH",
    body: { status, note: note?.trim() || undefined },
  });
}

/**
 * POST /admin/orders: saves an order taken on WhatsApp, by phone, on social media or in the shop.
 * Send the same `idempotencyKey` when retrying the same order, so it can't be saved twice.
 * A 409 CART_CHANGED lists the products that changed; a 400 lists problems by field.
 */
export async function createOrder(idempotencyKey: string, input: CreateAdminOrderInput): Promise<AdminOrder> {
  const { order } = await adminRequest<{ order: AdminOrder }>("/orders", {
    method: "POST",
    headers: { [IDEMPOTENCY_HEADER]: idempotencyKey },
    body: input,
  });
  return order;
}
