import { z } from "zod";
import type { DeliveryZone } from "./delivery.js";

/**
 * Customers aren't stored separately: checkout has no accounts, so a customer is everyone who
 * ordered with the same phone number, worked out from the orders.
 */
export const CUSTOMER_SORTS = ["recent", "spent", "orders"] as const;
export type CustomerSort = (typeof CUSTOMER_SORTS)[number];
export const CUSTOMER_SORT_LABELS: Record<CustomerSort, string> = { recent: "Latest order", spent: "Most spent", orders: "Most orders" };
export const ADMIN_CUSTOMERS_PAGE_SIZE = 20;

/** GET /api/v1/admin/customers query. `q` matches any name they ordered under, or phone digits. */
export const listCustomersQuerySchema = z.object({
  q: z.string().trim().max(60).optional(),
  sort: z.enum(CUSTOMER_SORTS).default("recent"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type ListCustomersQuery = z.input<typeof listCustomersQuerySchema>;

/** One customer (one phone number). Name and delivery zone are from their latest order. */
export type AdminCustomer = {
  phone: string;
  name: string;
  zone: DeliveryZone;
  /** Orders that weren't cancelled. */
  orders: number;
  cancelled: number;
  /** Totals of the orders that weren't cancelled, delivery included. */
  spent: number;
  firstOrderAt: string;
  lastOrderAt: string;
  lastOrderNumber: string;
};

export type AdminCustomerList = {
  customers: AdminCustomer[];
  page: number;
  pageSize: number;
  /** Customers matching the search, for paging. */
  total: number;
  /** All customers, ignoring the search: how many, and how many came back for another order. */
  summary: { customers: number; returning: number };
};
