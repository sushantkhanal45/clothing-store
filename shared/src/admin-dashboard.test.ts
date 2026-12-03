import { describe, expect, it } from "vitest";
import { nepalDate, nepalDayStart } from "./admin-dashboard.js";

describe("Nepal days", () => {
  it("dates a moment in Nepal time (UTC+5:45)", () => {
    expect(nepalDate(new Date("2026-12-02T18:14:59Z"))).toBe("2026-12-02");
    expect(nepalDate(new Date("2026-12-02T18:15:00Z"))).toBe("2026-12-03");
    expect(nepalDate(new Date("2026-12-03T06:00:00Z"))).toBe("2026-12-03");
  });

  it("finds midnight in Nepal for the day a moment falls on", () => {
    expect(nepalDayStart(new Date("2026-12-03T06:00:00Z")).toISOString()).toBe("2026-12-02T18:15:00.000Z");
    expect(nepalDayStart(new Date("2026-12-02T18:15:00Z")).toISOString()).toBe("2026-12-02T18:15:00.000Z");
    expect(nepalDayStart(new Date("2026-12-02T18:14:00Z")).toISOString()).toBe("2026-12-01T18:15:00.000Z");
  });
});
