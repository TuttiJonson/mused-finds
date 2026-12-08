// Checks what the AI said before we trust it. AI output is untrusted (PRD section 9).

export const CATEGORIES = ["Clothing", "Shoes", "Bags", "Accessories", "Furniture"] as const;
export type Category = (typeof CATEGORIES)[number];

/** Returns one of the five allowed categories, or null if the AI said anything else. */
export function cleanCategory(value: unknown): Category | null {
  if (typeof value !== "string") return null;
  const wanted = value.trim().toLowerCase();
  return CATEGORIES.find((c) => c.toLowerCase() === wanted) ?? null;
}

/** Lowercase, short, unique tags. At most 8, as the PRD asks (FR-15). */
export function cleanTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const tag = item
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 30);
    if (tag) seen.add(tag);
    if (seen.size === 8) break;
  }
  return [...seen];
}
