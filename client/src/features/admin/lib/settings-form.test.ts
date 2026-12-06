import { deliverySettingsSchema, storeProfileSchema, type StoreProfileInput } from "@clothing-store/shared";
import { describe, expect, it } from "vitest";
import { checkPart, rupeesFrom, sameValue, toDeliveryForm, toDeliveryInput } from "./settings-form";

const profile: StoreProfileInput = {
  name: "Himal Threads",
  tagline: "",
  contact: { phone: "", email: "hello@himal.com", address: "", hours: "", mapUrl: "" },
  social: { whatsapp: "", instagram: "", facebook: "", tiktok: "", youtube: "" },
};

const delivery = { insideValleyFee: 100, outsideValleyFee: 200, freeInsideValleyOver: 3000, insideValleyTime: "1 to 2 days", outsideValleyTime: "3 to 5 days" };

describe("settings: saving as the admin edits", () => {
  it("saves everything that's right while a wrong box keeps its saved value", () => {
    const edited = { ...profile, tagline: "Made in Kathmandu", contact: { ...profile.contact, email: "hello@" } };
    const { value, errors } = checkPart(storeProfileSchema, edited, profile);
    expect(errors).toEqual({ "contact.email": "Enter an email like hello@yourshop.com" });
    expect(value).toMatchObject({ tagline: "Made in Kathmandu", contact: { email: "hello@himal.com" } });
  });

  it("tidies what it saves, the same way the API does", () => {
    const { value, errors } = checkPart(storeProfileSchema, { ...profile, social: { ...profile.social, instagram: "instagram.com/himal" } }, profile);
    expect(errors).toEqual({});
    expect(value?.social.instagram).toBe("https://instagram.com/himal");
  });

  it("reads typed rupees", () => {
    expect(rupeesFrom("1,500")).toBe(1500);
    expect(rupeesFrom(" Rs. 150 ")).toBe(150);
    expect(rupeesFrom("")).toBeNaN();
    expect(rupeesFrom("12.5")).toBeNaN();
  });

  it("turns the delivery boxes into settings, free delivery on or off", () => {
    const form = toDeliveryForm(delivery);
    expect(form).toMatchObject({ insideValleyFee: "100", freeDelivery: true, freeInsideValleyOver: "3000" });
    expect(deliverySettingsSchema.parse(toDeliveryInput(form))).toEqual(delivery);
    expect(toDeliveryInput({ ...form, freeDelivery: false }).freeInsideValleyOver).toBeNull();
    // Off when saved: turning it on starts from the usual amount.
    expect(toDeliveryForm({ ...delivery, freeInsideValleyOver: null })).toMatchObject({ freeDelivery: false, freeInsideValleyOver: "3000" });
  });

  it("keeps the saved fee while a typed one is wrong", () => {
    const form = { ...toDeliveryForm(delivery), outsideValleyFee: "abc", insideValleyFee: "120" };
    const { value, errors } = checkPart(deliverySettingsSchema, toDeliveryInput(form), delivery);
    expect(errors).toEqual({ outsideValleyFee: "Enter an amount in rupees, e.g. 150" });
    expect(value).toMatchObject({ insideValleyFee: 120, outsideValleyFee: 200 });
  });

  it("compares saved values whatever the key order", () => {
    expect(sameValue({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 })).toBe(true);
    expect(sameValue(["cod", "online"], ["online", "cod"])).toBe(false);
  });
});
