import { describe, expect, it } from "vitest";
import { orderProgress } from "./order-progress";

const at = (n: number) => `2026-12-0${n}T10:00:00.000Z`;

describe("orderProgress", () => {
  it("marks the steps done, current and still to come, with their times", () => {
    const steps = orderProgress({ status: "CONFIRMED", history: [{ status: "PENDING", at: at(1) }, { status: "CONFIRMED", at: at(2) }] });
    expect(steps.map((s) => [s.label, s.state, s.at])).toEqual([
      ["Order received", "done", at(1)],
      ["Confirmed", "current", at(2)],
      ["On its way", "upcoming", undefined],
      ["Delivered", "upcoming", undefined],
    ]);
  });

  it("shows skipped steps as done, and Delivered as done", () => {
    const steps = orderProgress({ status: "DELIVERED", history: [{ status: "PENDING", at: at(1) }, { status: "DELIVERED", at: at(3) }] });
    expect(steps.map((s) => [s.status, s.state, s.at])).toEqual([
      ["PENDING", "done", at(1)],
      ["CONFIRMED", "done", undefined],
      ["SHIPPED", "done", undefined],
      ["DELIVERED", "done", at(3)],
    ]);
  });

  it("ends a cancelled order with Cancelled after the steps it reached", () => {
    const steps = orderProgress({ status: "CANCELLED", history: [{ status: "PENDING", at: at(1) }, { status: "CONFIRMED", at: at(2) }, { status: "CANCELLED", at: at(3) }] });
    expect(steps.map((s) => [s.label, s.state])).toEqual([
      ["Order received", "done"],
      ["Confirmed", "done"],
      ["Cancelled", "cancelled"],
    ]);
  });
});
