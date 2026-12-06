import type { NextRequest } from "next/server";
import { MAX_WISHLIST_IDS, type WishlistItems } from "@/features/cart/lib/wishlist-items";
import { forCard } from "@/features/catalog/lib/card-product";
import { getCatalog } from "@/features/catalog/services/catalog.service";

/**
 * GET /wishlist/items?ids=a,b,c: the saved products the wishlist page shows, in the order given,
 * from the cached catalogue. The page used to carry the whole catalogue, and the Wishlist link on
 * every page loaded it in the background (prefetch); now the browser gets only these. Products
 * the shop no longer shows are left out.
 */
export async function GET(request: NextRequest) {
  const given = (request.nextUrl.searchParams.get("ids") ?? "").split(",").map((id) => id.trim());
  const ids = [...new Set(given.filter(Boolean))].slice(0, MAX_WISHLIST_IDS);
  if (!ids.length) return Response.json({ products: [] } satisfies WishlistItems);

  try {
    const byId = new Map((await getCatalog()).map((product) => [product.id, product]));
    const products = ids.flatMap((id) => byId.get(id) ?? []).map(forCard);
    return Response.json({ products } satisfies WishlistItems, {
      // The catalogue behind it refreshes about once a minute. Kept in this browser only.
      headers: { "Cache-Control": "private, max-age=30" },
    });
  } catch {
    return Response.json(
      { error: { code: "WISHLIST_UNAVAILABLE", message: "Your saved pieces can't be loaded right now." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
