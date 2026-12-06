import { describe, expect, it } from "vitest";
import { apiUrlFrom } from "./api-url";

describe("API_URL", () => {
  it("is the API on this computer when it isn't set, off Vercel", () => {
    expect(apiUrlFrom({})).toBe("http://localhost:4000");
    expect(apiUrlFrom({ API_URL: "  " })).toBe("http://localhost:4000");
  });

  it("must be set on Vercel, where there's no API on this computer", () => {
    expect(() => apiUrlFrom({ VERCEL: "1" })).toThrow("API_URL isn't set. In Vercel, add API_URL");
  });

  it("is the address only, with a trailing slash dropped", () => {
    expect(apiUrlFrom({ API_URL: "https://myshop.vercel.app" })).toBe("https://myshop.vercel.app");
    expect(apiUrlFrom({ API_URL: " https://myshop.vercel.app/ ", VERCEL: "1" })).toBe("https://myshop.vercel.app");
    expect(apiUrlFrom({ API_URL: "http://localhost:4000" })).toBe("http://localhost:4000");
  });

  it("stops with what to fix when it's mistyped", () => {
    expect(() => apiUrlFrom({ API_URL: "myshop.vercel.app" })).toThrow('API_URL "myshop.vercel.app" isn\'t a web address');
    expect(() => apiUrlFrom({ API_URL: "localhost:4000" })).toThrow("must start with https://");
    expect(() => apiUrlFrom({ API_URL: "ftp://myshop.vercel.app" })).toThrow("must start with https://");
    expect(() => apiUrlFrom({ API_URL: "https://myshop.vercel.app/api/v1" })).toThrow(
      'API_URL "https://myshop.vercel.app/api/v1" should be the address only: https://myshop.vercel.app. The shop adds /api/v1 itself.',
    );
  });
});
