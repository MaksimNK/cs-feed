import type { Card } from "./schema";
export function duplicates(cards: Card[]) {
  const seen = new Map<string, string>();
  const matches: string[] = [];
  for (const c of cards) {
    for (const value of [c.title, c.body]) {
      const key = value
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]/gu, "");
      const previous = seen.get(key);
      if (previous && previous !== c.id) matches.push(previous + " / " + c.id);
      seen.set(key, c.id);
    }
  }
  return matches;
}
