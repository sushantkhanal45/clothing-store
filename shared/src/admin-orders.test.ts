import { describe, expect, it } from "vitest";
import { canChangeStatus, nextOrderStatus, ORDER_STATUS_FLOW } from "./admin-orders.js";
import { ORDER_STATUSES } from "./orders.js";

describe("order status flow", () => {
  it("moves forward, may skip steps, never goes back, and can cancel until delivered", () => {
    expect(canChangeStatus("PENDING", "CONFIRMED")).toBe(true);
    expect(canChangeStatus("PENDING", "DELIVERED")).toBe(true);
    expect(canChangeStatus("SHIPPED", "CONFIRMED")).toBe(false);
    expect(canChangeStatus("SHIPPED", "CANCELLED")).toBe(true);
    expect(canChangeStatus("DELIVERED", "CANCELLED")).toBe(false);
    expect(canChangeStatus("CANCELLED", "PENDING")).toBe(false);
  });

  it("suggests the usual next step", () => {
    expect(nextOrderStatus("PENDING")).toBe("CONFIRMED");
    expect(nextOrderStatus("CONFIRMED")).toBe("SHIPPED");
    expect(nextOrderStatus("SHIPPED")).toBe("DELIVERED");
    expect(nextOrderStatus("DELIVERED")).toBeNull();
    expect(nextOrderStatus("CANCELLED")).toBeNull();
  });

  it("has a rule for every status, and delivered and cancelled are final", () => {
    expect(Object.keys(ORDER_STATUS_FLOW).sort()).toEqual([...ORDER_STATUSES].sort());
    expect(ORDER_STATUS_FLOW.DELIVERED).toEqual([]);
    expect(ORDER_STATUS_FLOW.CANCELLED).toEqual([]);
  });
});
