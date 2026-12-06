import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import { MAX_WISHLIST_IDS } from "./wishlist-items";

const catalog = vi.hoisted(() => ({ products: [] as unknown[], down: false }));
vi.mock("@/features/catalog/services/catalog.service", () => ({
  getCatalog: async () => {
    if (catalog.down) throw new Error("API down");
    return catalog.products;
  },
}));

const { GET } = await import("@/app/(store)/wishlist/items/route");

const product = (id: string) => ({ id, slug: `product-${id}`, name: `Product ${id}` }) as unknown as ProductSummary;
const get = (ids: string) => GET(new NextRequest(`http://localhost/wishlist/items?ids=${encodeURIComponent(ids)}`));
const idsOf = async (response: Response) => ((await response.json()) as { products: ProductSummary[] }).products.map((p) => p.id);

beforeEach(() => {
  catalog.products = Array.from({ length: 150 }, (_, i) => product(String(i)));
  catalog.down = false;
});

describe("GET /wishlist/items", () => {
  it("answers only the saved products, in the order they were saved, leaving out ones the shop no longer shows", async () => {
    const response = await get("12,3,gone,7,3");
    expect(response.status).toBe(200);
    expect(await idsOf(response)).toEqual(["12", "3", "7"]);
    expect(response.headers.get("Cache-Control")).toBe("private, max-age=30");
  });

  it(`answers at most ${MAX_WISHLIST_IDS} products, and none for no ids`, async () => {
    expect(await idsOf(await get(catalog.products.map((p) => (p as ProductSummary).id).join(",")))).toHaveLength(MAX_WISHLIST_IDS);
    expect(await idsOf(await get(""))).toEqual([]);
  });

  it("says so when the catalogue can't be loaded", async () => {
    catalog.down = true;
    const response = await get("1");
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
