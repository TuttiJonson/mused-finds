// Matches a search against a person's saved finds. Plain code, no AI inside, so it can be tested on its own.

export type SearchableFind = {
  id: string;
  name: string;
  category: string;
  /** The person's own subcategory name, if the find has one. */
  subcategory?: string | null;
  tags: string[];
};

// A single weak hit on a word the AI suggested isn't enough to call something a match.
const MIN_SCORE = 2;

export type Match = { id: string; score: number; matched: string[] };

const STOP_WORDS = new Set([
  "a", "an", "the", "i", "my", "me", "mine", "saved", "save", "find", "finds", "piece", "pieces",
  "that", "this", "those", "these", "one", "ones", "some", "any", "with", "and", "or", "of", "in",
  "on", "for", "to", "from", "ask", "show", "got", "have", "had", "was", "were", "looking", "look",
]);

/** Lowercase, drop punctuation, and fold a plural to its singular so "boots" matches "boot". */
export function normalizeWord(word: string): string {
  const w = word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  if (w.length > 3 && w.endsWith("ies")) return `${w.slice(0, -3)}y`;
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

export function words(text: string): string[] {
  return text
    .split(/[\s\-/,]+/)
    .map(normalizeWord)
    .filter((w) => w.length > 0);
}

/** The words the person actually typed, without filler like "the" or "I saved". */
export function queryWords(query: string): string[] {
  const out = words(query).filter((w) => !STOP_WORDS.has(w));
  return [...new Set(out)];
}

/**
 * Scores every find against the search.
 * `typed` are the words the person typed. `related` are extra words the AI suggested (synonyms, a category).
 * Words the person typed count for more than ones the AI added.
 */
export function matchFinds(
  finds: SearchableFind[],
  typed: string[],
  related: string[],
  category: string | null,
): Match[] {
  const typedSet = new Set(typed);
  const relatedSet = new Set(related.filter((w) => !typedSet.has(w)));
  const weight = (w: string, typedPoints: number, relatedPoints: number) =>
    typedSet.has(w) ? typedPoints : relatedSet.has(w) ? relatedPoints : 0;

  const results: Match[] = [];
  for (const find of finds) {
    let score = 0;
    const matched: string[] = [];

    for (const tag of find.tags) {
      const points = Math.max(0, ...words(tag).map((w) => weight(w, 3, 1.5)));
      if (points > 0) {
        score += points;
        matched.push(tag);
      }
    }

    const nameSeen = new Set<string>();
    for (const w of words(find.name)) {
      if (nameSeen.has(w)) continue;
      nameSeen.add(w);
      const points = weight(w, 2, 1);
      if (points > 0) {
        score += points;
        if (!matched.some((m) => words(m).includes(w))) matched.push(w);
      }
    }

    const categoryWord = normalizeWord(find.category);
    if (find.category !== "Uncategorized") {
      const points = Math.max(weight(categoryWord, 2, 1), category && category === find.category ? 1 : 0);
      if (points > 0) score += points;
    }

    for (const w of new Set(find.subcategory ? words(find.subcategory) : [])) {
      const points = weight(w, 2, 1);
      if (points > 0) {
        score += points;
        if (!matched.some((m) => words(m).includes(w))) matched.push(w);
      }
    }

    if (score >= MIN_SCORE) results.push({ id: find.id, score, matched });
  }

  // Highest score first. Equal scores keep their original order (newest first).
  return results.sort((a, b) => b.score - a.score);
}
