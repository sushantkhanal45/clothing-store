import type { NextRequest } from "next/server";
import { getSearchIndex } from "@/features/catalog/services/catalog.service";
import { normaliseQuery, searchItems, SUGGESTION_LIMIT } from "@/features/search/lib/match";
import type { SearchSuggestions } from "@/features/search/models/search.model";

/**
 * GET /search/suggestions?q=black+boots: the header search's suggestions, worked out here
 * over the cached catalogue with the same matching as the search page. The browser gets
 * only the few that match, however many products the shop has.
 */
export async function GET(request: NextRequest) {
  const query = normaliseQuery(request.nextUrl.searchParams.get("q") ?? "");
  if (!query) return Response.json({ query, items: [] } satisfies SearchSuggestions);

  try {
    const items = searchItems(await getSearchIndex(), query, SUGGESTION_LIMIT);
    return Response.json({ query, items } satisfies SearchSuggestions, {
      // The catalogue behind it refreshes about once a minute, so a short browser cache is safe.
      headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=60" },
    });
  } catch {
    return Response.json(
      { error: { code: "SUGGESTIONS_UNAVAILABLE", message: "Suggestions aren't available right now." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
