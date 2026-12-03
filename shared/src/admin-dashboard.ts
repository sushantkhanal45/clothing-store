import { z } from "zod";
import type { AdminOrderSummary } from "./admin-orders.js";
import type { AdminProductSummary } from "./admin-products.js";
import type { ProductImage } from "./catalog.js";

/** The dashboard looks back over the last 7 or 30 days, today included. */
export const DASHBOARD_RANGES = ["7d", "30d"] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];
export const DASHBOARD_RANGE_DAYS: Record<DashboardRange, number> = { "7d": 7, "30d": 30 };

/** GET /api/v1/admin/dashboard query. */
export const dashboardQuerySchema = z.object({ range: z.enum(DASHBOARD_RANGES).default("7d") });
export type DashboardQuery = z.input<typeof dashboardQuerySchema>;

/** Nepal is UTC+5:45 all year (no daylight saving), so a day there is a fixed slice of UTC. */
const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/** The date in Nepal at this moment, e.g. "2026-12-03". */
export const nepalDate = (at: Date) => new Date(at.getTime() + NEPAL_OFFSET_MS).toISOString().slice(0, 10);

/** Midnight in Nepal at the start of the day `at` falls on. */
export const nepalDayStart = (at: Date) => new Date(Math.floor((at.getTime() + NEPAL_OFFSET_MS) / DAY_MS) * DAY_MS - NEPAL_OFFSET_MS);

/**
 * Sales are order totals (delivery included) of orders that weren't cancelled.
 * A new customer is a phone number whose first order (not cancelled) falls in the period.
 */
export type DashboardTotals = { sales: number; orders: number; averageOrder: number; newCustomers: number };

/** One day in Nepal time. */
export type DashboardDay = { date: string; sales: number; orders: number };

/** A product that sold in the period, most units first. */
export type DashboardTopProduct = { id: string; name: string; image?: ProductImage; unitsSold: number; sales: number };

export type AdminDashboard = {
  range: DashboardRange;
  /** Today's date in Nepal: the last of `days`. */
  today: string;
  /** Every day in the range, oldest first, including days without orders. */
  days: DashboardDay[];
  totals: DashboardTotals;
  /** The same stretch of time just before, to the same time of day, for comparison. */
  previous: DashboardTotals;
  /** Orders still to be handled, whenever they were placed. */
  waiting: { PENDING: number; CONFIRMED: number; SHIPPED: number };
  /** The store's own products in the shop with a size or colour sold out or nearly gone, worst first (up to 5). Demo products aren't included. */
  restock: AdminProductSummary[];
  /** How many products need restocking in all. */
  restockTotal: number;
  topProducts: DashboardTopProduct[];
  /** The newest orders, any status. */
  recentOrders: AdminOrderSummary[];
};
