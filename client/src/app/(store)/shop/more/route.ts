import type { NextRequest } from "next/server";
import { ROUTES } from "@/constants/routes";
import { forCard } from "@/features/catalog/lib/card-product";
import { applyListingQuery, applyScope, pageNumber, parseListingQuery } from "@/features/catalog/lib/listing";
import type { MoreProducts } from "@/features/catalog/lib/more-products";
import { PAGE_SIZE, type ListingScope } from "@/features/catalog/models/listing.model";
import { getCategoryPage, getCollectionPage } from "@/features/catalog/services/browse.service";
import { getCatalog } from "@/features/catalog/services/catalog.service";

/**
 * GET /shop/more?from=/categories/women&size=M&page=11: page 11 of that list, 24 products as
 * cards, for Load more. The list is worked out as on its own page: the cached catalogue, the
 * page's products (`from`: /shop, /categories/…, /collections/…, or /search with q), and the
 * same filters and sort. Load more used to redraw every page shown so far; now the browser gets
 * one page and adds it, however far the shopper goes.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const page = pageNumber(params.get("page"));
  if (!page) return problem(400, "BAD_REQUEST", "Say which page: page=2, 3…");

  try {
    const scope = await scopeOf(params.get("from") ?? "", params);
    if (!scope) return problem(404, "LIST_NOT_FOUND", "That list isn't in the shop.");

    const query = parseListingQuery(Object.fromEntries([...new Set(params.keys())].map((key) => [key, params.getAll(key)])));
    const products = applyListingQuery(applyScope(await getCatalog(), scope), query);
    const start = (page - 1) * PAGE_SIZE;
    return Response.json({ products: products.slice(start, start + PAGE_SIZE).map(forCard), total: products.length } satisfies MoreProducts, {
      // The catalogue behind it refreshes about once a minute. Kept in this browser only.
      headers: { "Cache-Control": "private, max-age=30" },
    });
  } catch {
    return problem(503, "PRODUCTS_UNAVAILABLE", "More products can't be loaded right now.");
  }
}

/** The products a list covers, worked out from its path as its page does. Null for a list the shop doesn't have. */
async function scopeOf(from: string, params: URLSearchParams): Promise<ListingScope | null> {
  if (from === ROUTES.shop) return { kind: "all" };
  if (from === ROUTES.search) {
    const query = params.get("q")?.trim();
    return query ? { kind: "search", query } : null;
  }
  const [, kind, slug] = /^\/(categories|collections)\/([^/?#]{1,200})$/.exec(from) ?? [];
  if (!slug) return null;
  const page = kind === "categories" ? await getCategoryPage(slug) : await getCollectionPage(slug);
  return page?.scope ?? null;
}

const problem = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
