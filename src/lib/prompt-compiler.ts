import type { IndustryPreset } from "@/types/studio";
import { STYLE_PRESETS } from "./styles";

export function compilePrompt(
  preset: IndustryPreset,
  fieldValues: Record<string, string>,
  styleId: string,
  negativePrompt: string,
  learnedStylePrompt?: string
): { rawPrompt: string; compiledPrompt: string } {
  let rendered = preset.promptTemplate.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const val = fieldValues[key]?.trim();
    if (val) return val;
    const fieldDef = preset.fields.find((f) => f.key === key);
    return fieldDef?.defaultValue?.trim() || "";
  });

  // Clean up redundant punctuation or extra whitespace from empty optional fields
  rendered = rendered
    .replace(/\s+/g, " ")
    .replace(/\.\s*\./g, ".")
    .replace(/,\s*,/g, ",")
    .trim();

  const style = STYLE_PRESETS.find((s) => s.id === styleId);
  const parts: string[] = [rendered];

  if (style && style.promptSuffix) {
    parts.push(style.promptSuffix);
  }

  const trimmedLearned = learnedStylePrompt?.trim();
  if (trimmedLearned) {
    parts.push(`Reference visual style DNA: ${trimmedLearned}`);
  }

  const trimmedNegative = negativePrompt.trim();
  if (trimmedNegative) {
    parts.push(`Avoid: ${trimmedNegative}`);
  }

  return {
    rawPrompt: rendered,
    compiledPrompt: parts.filter(Boolean).join(". "),
  };
}

export function compileProPrompt(
  spatialText: string,
  styleId: string,
  negativePrompt: string,
  learnedStylePrompt?: string
): string {
  const style = STYLE_PRESETS.find((s) => s.id === styleId);
  const parts: string[] = [spatialText.trim()];

  if (style && style.promptSuffix) {
    parts.push(style.promptSuffix);
  }

  const trimmedLearned = learnedStylePrompt?.trim();
  if (trimmedLearned) {
    parts.push(`Reference visual style DNA: ${trimmedLearned}`);
  }

  const trimmedNegative = negativePrompt.trim();
  if (trimmedNegative) {
    parts.push(`Avoid: ${trimmedNegative}`);
  }

  return parts.filter(Boolean).join(". ");
}
