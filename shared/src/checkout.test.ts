import { describe, expect, it } from "vitest";
import { checkoutSchema } from "./checkout.js";
import { mobileInput } from "./nepal.js";
import { toPaymentMethod } from "./payment-methods.js";

const details = {
  fullName: "Sita Sharma",
  phone: "9841234567",
  zone: "INSIDE_VALLEY",
  address: "Thamel Marg, Kathmandu-26, near the blue gate",
  paymentMethod: "cod",
};

/** The first message for a field, as the checkout form shows it. */
function firstError(values: Record<string, unknown>, field: string): string | undefined {
  const result = checkoutSchema.safeParse({ ...details, ...values });
  return result.success ? undefined : result.error.issues.find((issue) => issue.path[0] === field)?.message;
}

describe("checkout details", () => {
  it("takes a name, a mobile number, the delivery zone, an address and a way to pay", () => {
    expect(checkoutSchema.parse({ ...details, fullName: "  Sita Sharma ", address: "  Thamel Marg, Kathmandu " })).toEqual({
      ...details,
      address: "Thamel Marg, Kathmandu",
    });
  });

  it("takes only a 10-digit Nepali mobile number", () => {
    expect(firstError({ phone: "" }, "phone")).toBe("Enter your mobile number");
    expect(firstError({ phone: "98-4123-4567" }, "phone")).toBe("Use digits only, e.g. 98XXXXXXXX");
    expect(firstError({ phone: "+9779841234567" }, "phone")).toBe("Use digits only, e.g. 98XXXXXXXX");
    expect(firstError({ phone: "984123456" }, "phone")).toBe("Enter all 10 digits of your mobile number");
    expect(firstError({ phone: "98412345678" }, "phone")).toBe("Enter all 10 digits of your mobile number");
    expect(firstError({ phone: "0141234567" }, "phone")).toBe("Enter a Nepali mobile number, starting with 96, 97 or 98");
    for (const phone of ["9612345678", "9712345678", "9812345678"]) expect(firstError({ phone }, "phone")).toBeUndefined();
  });

  it("asks where the order goes and for enough of the address to find it", () => {
    expect(firstError({ zone: "" }, "zone")).toBe("Choose where we're delivering");
    expect(firstError({ zone: "MARS" }, "zone")).toBe("Choose where we're delivering");
    expect(firstError({ address: "   " }, "address")).toBe("Enter your delivery address");
    expect(firstError({ address: "Thamel" }, "address")).toBe("Add a little more: tole, ward, municipality and district");
    expect(firstError({ address: "x".repeat(301) }, "address")).toBe("Keep the address under 300 characters");
  });

  it("takes cash on delivery or online payment", () => {
    expect(firstError({ paymentMethod: "online" }, "paymentMethod")).toBeUndefined();
    expect(firstError({ paymentMethod: "esewa" }, "paymentMethod")).toBe("Choose how you'll pay");
  });
});

describe("the mobile number field", () => {
  it("keeps digits only, drops Nepal's +977 code and stops at 10 digits", () => {
    expect(mobileInput("98a41-23 45")).toBe("98412345");
    expect(mobileInput("+977 984-1234567")).toBe("9841234567");
    expect(mobileInput("98412345678")).toBe("9841234567");
    expect(mobileInput("9771234567")).toBe("9771234567");
  });
});

describe("older ways to pay", () => {
  it("count eSewa and Khalti as online payment", () => {
    expect(toPaymentMethod("esewa")).toBe("online");
    expect(toPaymentMethod("khalti")).toBe("online");
    expect(toPaymentMethod("cod")).toBe("cod");
  });
});
