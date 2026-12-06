import { describe, expect, it } from "vitest";
import { toOrigin } from "../src/config/env.js";

describe("CORS_ORIGINS entries", () => {
  it("are kept the way browsers send them", () => {
    expect(toOrigin("https://myshop.com")).toBe("https://myshop.com");
    // A trailing slash would never match a browser's Origin header.
    expect(toOrigin("https://myshop.com/")).toBe("https://myshop.com");
    expect(toOrigin("http://localhost:3000")).toBe("http://localhost:3000");
    expect(toOrigin("HTTPS://MyShop.com")).toBe("https://myshop.com");
  });

  it("are refused when they aren't a site's address", () => {
    for (const typo of ["myshop.com", "localhost:3000", "ftp://myshop.com", "https://myshop.com/shop", "https://myshop.com?x=1", "https://", ""]) {
      expect(toOrigin(typo), typo).toBeNull();
    }
  });
});
