"use client";

import { useEffect, useState } from "react";
import { ROUTES } from "@/constants/routes";
import { normaliseQuery } from "../lib/match";
import type { SearchItem, SearchSuggestions } from "../models/search.model";

/** Wait this long after a keystroke before asking, so fast typing sends one request, not one per letter. */
const TYPING_PAUSE_MS = 120;
/** Answers are reused for a minute, so deleting a letter shows the earlier suggestions at once. */
const FRESH_MS = 60_000;
const KEEP = 50;
const recent = new Map<string, { at: number; items: SearchItem[] }>();

type Answer = { query: string; items: SearchItem[]; failed: boolean };

export type Suggestions = {
  /** Suggestions for what's typed. While the next ones load, the previous ones stay if the shopper is still typing the same word(s). */
  items: SearchItem[];
  /** True until the suggestions for exactly what's typed have arrived. */
  loading: boolean;
  /** They couldn't be loaded (offline, or the shop's server is down). Searching with Enter still works. */
  failed: boolean;
};

/** The header search's suggestions, from the shop's server (GET /search/suggestions). */
export function useSuggestions(typed: string): Suggestions {
  const query = normaliseQuery(typed);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const kept = recent.get(query);
    const fresh = kept && Date.now() - kept.at < FRESH_MS ? kept.items : null;

    const timer = window.setTimeout(
      async () => {
        if (fresh) {
          setAnswer({ query, items: fresh, failed: false });
          return;
        }
        try {
          const response = await fetch(ROUTES.searchSuggestions(query), { signal: controller.signal });
          if (!response.ok) throw new Error(`Suggestions: ${response.status}`);
          const { items } = (await response.json()) as SearchSuggestions;
          recent.delete(query);
          recent.set(query, { at: Date.now(), items });
          if (recent.size > KEEP) recent.delete(recent.keys().next().value!);
          setAnswer({ query, items, failed: false });
        } catch {
          if (!controller.signal.aborted) setAnswer({ query, items: [], failed: true });
        }
      },
      fresh ? 0 : TYPING_PAUSE_MS,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  if (!query) return { items: [], loading: false, failed: false };
  if (answer?.query === query) return { items: answer.items, loading: false, failed: answer.failed };
  // Typing on ("boot" → "boots") or deleting ("boots" → "boot"): keep the last suggestions until the new ones arrive.
  const related = answer && !answer.failed && (query.startsWith(answer.query) || answer.query.startsWith(query));
  return { items: related ? answer.items : [], loading: true, failed: false };
}
