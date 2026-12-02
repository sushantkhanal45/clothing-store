import { describe, expect, it } from "vitest";
import { normalizeNepaliMobile, storeProfileSchema, whatsappUrl, type StoreProfileInput } from "./store-profile.js";

const profile = (overrides: { contact?: Partial<StoreProfileInput["contact"]>; social?: Partial<StoreProfileInput["social"]> } = {}): StoreProfileInput => ({
  name: "Himal Threads",
  tagline: "Made in Kathmandu",
  contact: { phone: "+977 1-4400000", email: "hello@himal.com", address: "Thamel, Kathmandu", hours: "10 am to 7 pm", mapUrl: "", ...overrides.contact },
  social: { whatsapp: "", instagram: "", facebook: "", tiktok: "", youtube: "", ...overrides.social },
});

describe("store profile", () => {
  it("turns pasted links into full https links and the WhatsApp number into 10 digits", () => {
    const saved = storeProfileSchema.parse(
      profile({
        contact: { mapUrl: "maps.app.goo.gl/abc123" },
        social: { whatsapp: "+977 981-234 5678", instagram: "instagram.com/himal", facebook: "http://www.facebook.com/himal", tiktok: "https://www.tiktok.com/@himal", youtube: "youtu.be/xyz" },
      }),
    );
    expect(saved.social).toEqual({
      whatsapp: "9812345678",
      instagram: "https://instagram.com/himal",
      facebook: "https://www.facebook.com/himal",
      tiktok: "https://www.tiktok.com/@himal",
      youtube: "https://youtu.be/xyz",
    });
    expect(saved.contact.mapUrl).toBe("https://maps.app.goo.gl/abc123");
    expect(whatsappUrl(saved.social.whatsapp)).toBe("https://wa.me/9779812345678");
  });

  it("allows every link to be left empty", () => {
    expect(storeProfileSchema.parse(profile()).social).toEqual({ whatsapp: "", instagram: "", facebook: "", tiktok: "", youtube: "" });
  });

  it("explains a link to the wrong site, a bad number or email, and a missing name", () => {
    const result = storeProfileSchema.safeParse({
      ...profile({ contact: { email: "hello@" }, social: { instagram: "facebook.com/himal", whatsapp: "12345", tiktok: "javascript:alert(1)" } }),
      name: "",
    });
    expect(result.success).toBe(false);
    const problems = Object.fromEntries(result.error!.issues.map((issue) => [issue.path.join("."), issue.message]));
    expect(problems).toMatchObject({
      name: "Enter the store name",
      "contact.email": expect.stringContaining("email"),
      "social.instagram": expect.stringContaining("Instagram link"),
      "social.whatsapp": expect.stringContaining("Nepali mobile"),
      "social.tiktok": expect.stringContaining("TikTok link"),
    });
  });

  it("recognises Nepali mobile numbers", () => {
    expect(normalizeNepaliMobile("9841234567")).toBe("9841234567");
    expect(normalizeNepaliMobile("977-984-1234567")).toBe("9841234567");
    expect(normalizeNepaliMobile("01-4400000")).toBeNull();
  });
});
