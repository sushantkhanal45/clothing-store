import {
  DASHBOARD_RANGE_DAYS,
  LOW_STOCK_AT,
  nepalDate,
  nepalDayStart,
  type AdminDashboard,
  type DashboardRange,
  type DashboardTotals,
} from "@clothing-store/shared";
import type { Types } from "mongoose";
import { toAdminSummary } from "../products/admin-product.service.js";
import { toProductSummary } from "../products/product.mapper.js";
import { Product, type ProductRecord } from "../products/product.model.js";
import { toOrderSummary } from "../orders/admin-order.service.js";
import { Order, type OrderRecord } from "../orders/order.model.js";

const DAY_MS = 24 * 60 * 60_000;
const LIST_SIZE = 5;
/** Cancelled orders aren't sales. */
const COUNTED = { status: { $ne: "CANCELLED" } };

type Period = { from: Date; to: Date };

/** Sales and order count per Nepal day in the period. */
async function salesByDay({ from, to }: Period) {
  const rows = await Order.aggregate<{ _id: string; sales: number; orders: number }>([
    { $match: { ...COUNTED, createdAt: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "+05:45" } },
        sales: { $sum: "$total" },
        orders: { $sum: 1 },
      },
    },
  ]);
  return new Map(rows.map((row) => [row._id, row]));
}

async function salesTotal({ from, to }: Period) {
  const [row] = await Order.aggregate<{ sales: number; orders: number }>([
    { $match: { ...COUNTED, createdAt: { $gte: from, $lt: to } } },
    { $group: { _id: null, sales: { $sum: "$total" }, orders: { $sum: 1 } } },
  ]);
  return { sales: row?.sales ?? 0, orders: row?.orders ?? 0 };
}

/** Phone numbers whose first order falls in each period. */
async function newCustomers(current: Period, previous: Period) {
  const rows = await Order.aggregate<{ _id: "current" | "previous"; n: number }>([
    { $match: COUNTED },
    { $group: { _id: "$customer.phone", first: { $min: "$createdAt" } } },
    { $match: { first: { $gte: previous.from } } },
    {
      $group: {
        _id: {
          $switch: {
            branches: [
              { case: { $and: [{ $gte: ["$first", current.from] }, { $lte: ["$first", current.to] }] }, then: "current" },
              { case: { $lt: ["$first", previous.to] }, then: "previous" },
            ],
            default: "neither",
          },
        },
        n: { $sum: 1 },
      },
    },
  ]);
  const count = (period: "current" | "previous") => rows.find((row) => row._id === period)?.n ?? 0;
  return { current: count("current"), previous: count("previous") };
}

/** Best sellers by units in the period. Name and photo come from the product as it is now. */
async function topProducts({ from, to }: Period): Promise<AdminDashboard["topProducts"]> {
  const rows = await Order.aggregate<{ _id: Types.ObjectId; name: string; image?: { url?: string; alt?: string }; unitsSold: number; sales: number }>([
    { $match: { ...COUNTED, createdAt: { $gte: from, $lte: to } } },
    { $sort: { createdAt: 1 } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.product",
        name: { $last: "$items.name" },
        image: { $last: "$items.image" },
        unitsSold: { $sum: "$items.quantity" },
        sales: { $sum: "$items.lineTotal" },
      },
    },
    { $sort: { unitsSold: -1, sales: -1, _id: 1 } },
    { $limit: LIST_SIZE },
  ]);
  const products = await Product.find({ _id: { $in: rows.map((row) => row._id) } }).lean<ProductRecord[]>();
  const byId = new Map(products.map((product) => [product._id.toString(), toProductSummary(product)]));

  return rows.map((row) => {
    const product = byId.get(row._id.toString());
    const sold = row.image?.url ? { url: row.image.url, alt: row.image.alt ?? row.name } : undefined;
    return {
      id: row._id.toString(),
      name: product?.name ?? row.name,
      image: product?.images[0] ?? sold,
      unitsSold: row.unitsSold,
      sales: row.sales,
    };
  });
}

/**
 * The store's own products that customers can order now, with a size or colour sold out or
 * nearly gone: sold out first. Demo products are left out: their stock is staged (edge sizes
 * show "only 2 left" on purpose), not stock anyone needs to buy in.
 */
async function restock(): Promise<Pick<AdminDashboard, "restock" | "restockTotal">> {
  const stockOf = (cond: Record<string, unknown>) => ({ $size: { $filter: { input: "$variants", cond } } });
  const [result] = await Product.aggregate<{ items: ProductRecord[]; total: { n: number }[] }>([
    { $match: { availability: "ACTIVE", source: { $ne: "DEMO" } } },
    {
      $addFields: {
        soldOutCount: stockOf({ $eq: ["$$this.stock", 0] }),
        lowStockCount: stockOf({ $and: [{ $gt: ["$$this.stock", 0] }, { $lte: ["$$this.stock", LOW_STOCK_AT] }] }),
      },
    },
    { $match: { $or: [{ soldOutCount: { $gt: 0 } }, { lowStockCount: { $gt: 0 } }] } },
    { $sort: { soldOutCount: -1, lowStockCount: -1, name: 1, _id: 1 } },
    { $facet: { items: [{ $limit: LIST_SIZE }], total: [{ $count: "n" }] } },
  ]);
  return { restock: (result?.items ?? []).map(toAdminSummary), restockTotal: result?.total[0]?.n ?? 0 };
}

async function waitingOrders(): Promise<AdminDashboard["waiting"]> {
  const rows = await Order.aggregate<{ _id: keyof AdminDashboard["waiting"]; n: number }>([
    { $match: { status: { $in: ["PENDING", "CONFIRMED", "SHIPPED"] } } },
    { $group: { _id: "$status", n: { $sum: 1 } } },
  ]);
  const waiting = { PENDING: 0, CONFIRMED: 0, SHIPPED: 0 };
  for (const row of rows) waiting[row._id] = row.n;
  return waiting;
}

const totals = (sales: number, orders: number, newCustomers: number): DashboardTotals => ({
  sales,
  orders,
  averageOrder: orders ? Math.round(sales / orders) : 0,
  newCustomers,
});

/**
 * Everything the dashboard shows, for the last 7 or 30 days in Nepal time (today so far
 * included). The comparison period is the same length just before, up to the same time
 * of day, so a morning isn't compared with a whole day.
 */
export async function getDashboard(range: DashboardRange, now = new Date()): Promise<AdminDashboard> {
  const dayCount = DASHBOARD_RANGE_DAYS[range];
  const span = dayCount * DAY_MS;
  const current: Period = { from: new Date(nepalDayStart(now).getTime() - (dayCount - 1) * DAY_MS), to: now };
  const previous: Period = { from: new Date(current.from.getTime() - span), to: new Date(now.getTime() - span) };

  const [byDay, before, customers, top, stock, waiting, recent] = await Promise.all([
    salesByDay(current),
    salesTotal(previous),
    newCustomers(current, previous),
    topProducts(current),
    restock(),
    waitingOrders(),
    Order.find().sort({ createdAt: -1, _id: -1 }).limit(LIST_SIZE).lean<OrderRecord[]>(),
  ]);

  const days = Array.from({ length: dayCount }, (_, i) => {
    const date = nepalDate(new Date(current.from.getTime() + i * DAY_MS));
    const day = byDay.get(date);
    return { date, sales: day?.sales ?? 0, orders: day?.orders ?? 0 };
  });
  const sales = days.reduce((sum, day) => sum + day.sales, 0);
  const orders = days.reduce((sum, day) => sum + day.orders, 0);

  return {
    range,
    today: nepalDate(now),
    days,
    totals: totals(sales, orders, customers.current),
    previous: totals(before.sales, before.orders, customers.previous),
    waiting,
    ...stock,
    topProducts: top,
    recentOrders: recent.map(toOrderSummary),
  };
}
