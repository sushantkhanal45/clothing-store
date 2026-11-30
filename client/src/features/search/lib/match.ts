import type { SearchItem } from "../models/search.model";

export const normalise = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // "Piqué" matches "pique"
    .trim();

/** True when every word of the query appears in the text (accents and case ignored). */
export function matchesAllWords(text: string, query: string): boolean {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  const haystack = normalise(text);
  return words.every((word) => haystack.includes(word));
}

/**
 * Instant search over the suggestion index. Every word in the query must appear
 * somewhere in the product's name, category or keywords. Name matches rank first.
 */
export function searchItems(items: SearchItem[], query: string, limit = 6): SearchItem[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  return items
    .map((item) => {
      const name = normalise(item.name);
      const haystack = `${name} ${normalise(item.categoryName)} ${item.keywords.map(normalise).join(" ")}`;
      if (!words.every((word) => haystack.includes(word))) return null;
      const score = name.startsWith(words[0]!) ? 0 : words.every((word) => name.includes(word)) ? 1 : 2;
      return { item, score };
    })
    .filter((result): result is { item: SearchItem; score: number } => result !== null)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((result) => result.item);
}
