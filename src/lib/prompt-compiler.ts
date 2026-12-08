import type { IndustryField } from "@/types/studio";

/** Fill {{key}} placeholders. Empty values fall back to the field default, then to "". */
export function renderTemplate(
  template: string,
  fields: IndustryField[],
  values: Record<string, string>
): string {
  return template
    .replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
      const val = values[key]?.trim();
      if (val) return val;
      return fields.find((f) => f.key === key)?.defaultValue?.trim() || "";
    })
    // Clean up punctuation / whitespace left behind by empty optional fields
    .replace(/\s+/g, " ")
    .replace(/\.\s*\./g, ".")
    .replace(/,\s*,/g, ",")
    .replace(/\s+([.,])/g, "$1")
    .trim();
}

/** Append style, style DNA and negative prompt to the base prompt. */
export function appendModifiers(
  base: string,
  styleSuffix: string,
  negativePrompt: string,
  styleDna?: string
): string {
  const parts: string[] = [base.trim()];
  if (styleSuffix.trim()) parts.push(styleSuffix.trim());
  if (styleDna?.trim()) parts.push(`Reference visual style DNA: ${styleDna.trim()}`);
  if (negativePrompt.trim()) parts.push(`Avoid: ${negativePrompt.trim()}`);
  // Strip trailing punctuation so joining never produces "..", ".," etc.
  return parts
    .map((p) => p.replace(/[\s.,;，。；]+$/u, ""))
    .filter(Boolean)
    .join(". ");
}
