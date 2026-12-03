import type { AdminCustomerList, ListCustomersQuery } from "@clothing-store/shared";
import { adminRequest } from "./admin-api";

/** GET /admin/customers: everyone who has ordered, one per phone number, 20 per page. */
export function listCustomers(query: ListCustomersQuery, signal?: AbortSignal): Promise<AdminCustomerList> {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.sort && query.sort !== "recent") params.set("sort", query.sort);
  if (query.page && Number(query.page) > 1) params.set("page", String(query.page));
  return adminRequest<AdminCustomerList>(`/customers${params.size ? `?${params}` : ""}`, { signal });
}
