import { describe, expect, it } from "vitest";
import type { DeliverySettings } from "@/features/store/models/store.model";
import { amountToFreeDelivery, deliveryFee, isInsideValley } from "./pricing";

const settings: DeliverySettings = {
  insideValleyFee: 100,
  outsideValleyFee: 200,
  freeInsideValleyOver: 3000,
  insideValleyTime: "1 to 2 days",
  outsideValleyTime: "3 to 5 days",
};

describe("delivery pricing", () => {
  it("knows the Kathmandu Valley districts", () => {
    expect(isInsideValley("Lalitpur")).toBe(true);
    expect(isInsideValley("Kaski")).toBe(false);
    expect(isInsideValley(undefined)).toBe(false);
  });

  it("charges by zone and makes valley delivery free over the threshold", () => {
    expect(deliveryFee(2000, undefined, settings)).toBeNull();
    expect(deliveryFee(2000, "Kathmandu", settings)).toBe(100);
    expect(deliveryFee(3000, "Bhaktapur", settings)).toBe(0);
    expect(deliveryFee(9000, "Kaski", settings)).toBe(200);
  });

  it("reports how far the cart is from free delivery", () => {
    expect(amountToFreeDelivery(2450, settings)).toBe(550);
    expect(amountToFreeDelivery(5000, settings)).toBe(0);
  });
});
