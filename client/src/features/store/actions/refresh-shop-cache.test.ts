import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ token: undefined as string | undefined, updateTag: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (name === "store_admin_token" && mocks.token ? { name, value: mocks.token } : undefined) }),
}));
vi.mock("next/cache", () => ({ updateTag: mocks.updateTag, revalidateTag: mocks.revalidateTag }));

const { refreshShopCache } = await import("./refresh-shop-cache");

/** The API's answer to /admin/auth/me. */
let me = 200;
const fetchMock = vi.fn(async () => new Response(null, { status: me }));
let now = 1_000_000;

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(Date, "now").mockImplementation(() => now);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  mocks.token = undefined;
  me = 200;
  now += 60_000;
});

describe("refreshShopCache", () => {
  it("refreshes at once for the signed-in admin, checked with the API", async () => {
    mocks.token = "signed.admin.token";
    await refreshShopCache("products");
    await refreshShopCache("products");

    expect(mocks.updateTag).toHaveBeenCalledTimes(2);
    expect(mocks.updateTag).toHaveBeenCalledWith("products");
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/v1\/admin\/auth\/me$/),
      expect.objectContaining({ headers: expect.objectContaining({ Cookie: "store_admin_token=signed.admin.token" }) }),
    );
  });

  it("gives anyone else a background refresh, at most every 30 seconds per part", async () => {
    await refreshShopCache("store");
    await refreshShopCache("store");
    now += 29_000;
    await refreshShopCache("store");
    await refreshShopCache("collections");

    expect(mocks.updateTag).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.revalidateTag.mock.calls).toEqual([
      ["store", "max"],
      ["collections", "max"],
    ]);

    now += 2_000;
    await refreshShopCache("store");
    expect(mocks.revalidateTag).toHaveBeenLastCalledWith("store", "max");
  });

  it("treats a sign-in the API refuses, or an API it can't reach, like anyone else", async () => {
    mocks.token = "expired.admin.token";
    me = 401;
    await refreshShopCache("homepage");
    expect(mocks.updateTag).not.toHaveBeenCalled();
    expect(mocks.revalidateTag).toHaveBeenCalledWith("homepage", "max");

    now += 60_000;
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await refreshShopCache("homepage");
    expect(mocks.updateTag).not.toHaveBeenCalled();
    expect(mocks.revalidateTag).toHaveBeenCalledTimes(2);
  });

  it("ignores parts it doesn't know", async () => {
    mocks.token = "signed.admin.token";
    await refreshShopCache("everything" as never);
    await refreshShopCache({ toString: () => "products" } as never);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.updateTag).not.toHaveBeenCalled();
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });
});
