import { describe, expect, it } from "vitest";
import { deliverySettingsSchema } from "./admin-settings.js";
import { amountToFreeDelivery, deliveryFee, zoneOfDistrict, type DeliverySettings } from "./delivery.js";

const settings: DeliverySettings = {
  insideValleyFee: 100,
  outsideValleyFee: 200,
  freeInsideValleyOver: 3000,
  insideValleyTime: "1 to 2 days",
  outsideValleyTime: "3 to 5 days",
};

describe("delivery pricing", () => {
  it("knows the zone of an older order's district", () => {
    expect(zoneOfDistrict("Lalitpur")).toBe("INSIDE_VALLEY");
    expect(zoneOfDistrict("Kaski")).toBe("OUTSIDE_VALLEY");
    expect(zoneOfDistrict(undefined)).toBe("OUTSIDE_VALLEY");
  });

  it("charges by zone and makes valley delivery free over the threshold", () => {
    expect(deliveryFee(2000, undefined, settings)).toBeNull();
    expect(deliveryFee(2000, "INSIDE_VALLEY", settings)).toBe(100);
    expect(deliveryFee(3000, "INSIDE_VALLEY", settings)).toBe(0);
    expect(deliveryFee(9000, "OUTSIDE_VALLEY", settings)).toBe(200);
  });

  it("reports how far the cart is from free delivery", () => {
    expect(amountToFreeDelivery(2450, settings)).toBe(550);
    expect(amountToFreeDelivery(5000, settings)).toBe(0);
  });

  it("can turn free delivery off", () => {
    const noFree = { ...settings, freeInsideValleyOver: null };
    expect(deliveryFee(50_000, "INSIDE_VALLEY", noFree)).toBe(100);
    expect(amountToFreeDelivery(2450, noFree)).toBeNull();
  });
});

describe("delivery settings rules", () => {
  it("accepts whole rupees, tidies the times, and allows no free delivery", () => {
    expect(deliverySettingsSchema.parse({ ...settings, freeInsideValleyOver: null, insideValleyTime: "  Same day " })).toMatchObject({
      freeInsideValleyOver: null,
      insideValleyTime: "Same day",
    });
  });

  it("explains each wrong field", () => {
    const result = deliverySettingsSchema.safeParse({ ...settings, insideValleyFee: 99.5, outsideValleyFee: -1, freeInsideValleyOver: 0, outsideValleyTime: "" });
    const fields = result.error?.issues.map((issue) => issue.path.join("."));
    expect(fields).toEqual(expect.arrayContaining(["insideValleyFee", "outsideValleyFee", "freeInsideValleyOver", "outsideValleyTime"]));
    const notANumber = deliverySettingsSchema.safeParse({ ...settings, insideValleyFee: Number.NaN });
    expect(notANumber.error?.issues[0]?.message).toBe("Enter an amount in rupees, e.g. 150");
  });
});
