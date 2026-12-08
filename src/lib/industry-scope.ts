/**
 * Unified industry applicability scope for scenes, visual styles, layout presets, and models.
 * - `[]` (empty array) = universal (available in ALL industries, including newly created ones)
 * - `[id]` = exclusive to one industry
 * - `[id1, id2, ...]` = available in the selected industries
 */

export function sanitizeIndustryIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const v = item.trim();
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}

export function parseIndustryIds(raw: unknown, fallbackSingle?: string | null): string[] {
  if (Array.isArray(raw)) {
    return sanitizeIndustryIds(raw);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return sanitizeIndustryIds(parsed);
      } catch {
        // Ignore malformed JSON and fall back
      }
    }
  }
  if (fallbackSingle && fallbackSingle.trim()) {
    return [fallbackSingle.trim()];
  }
  return [];
}

export function serializeIndustryIds(input: unknown): string {
  return JSON.stringify(sanitizeIndustryIds(input));
}

export function matchesIndustry(
  industryIds: string[] | undefined | null,
  categoryId: string
): boolean {
  if (!industryIds || industryIds.length === 0) return true;
  return industryIds.includes(categoryId);
}
