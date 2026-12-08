import type { AspectRatioId, QualityLevel } from "@/types/studio";
import { QUALITY_ORDER, RATIO_ORDER } from "./model-config";

/**
 * Per-category generation parameters. Empty allow-lists mean "everything is allowed",
 * so a brand new category works out of the box and admins only restrict what they need to.
 */
export interface CategoryConfig {
  /** style_presets ids; [] = all enabled styles */
  allowedStyleIds: string[];
  /** [] = all ratios */
  allowedRatios: AspectRatioId[];
  /** model_pricings ids; [] = all enabled models */
  allowedModelIds: string[];
  /** "" = no category default (scene default / first allowed is used) */
  defaultStyleId: string;
  defaultRatio: AspectRatioId | "";
  defaultModelId: string;
  defaultQuality: QualityLevel | "";
}

export const EMPTY_CATEGORY_CONFIG: CategoryConfig = {
  allowedStyleIds: [],
  allowedRatios: [],
  allowedModelIds: [],
  defaultStyleId: "",
  defaultRatio: "",
  defaultModelId: "",
  defaultQuality: "",
};

const strList = (v: unknown, max = 100): string[] =>
  Array.isArray(v)
    ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim()))].slice(0, max)
    : [];

export function parseCategoryConfig(raw: unknown): CategoryConfig {
  let obj: Record<string, unknown> = {};
  if (typeof raw === "string") {
    try {
      obj = raw ? JSON.parse(raw) : {};
    } catch {
      obj = {};
    }
  } else if (raw && typeof raw === "object") {
    obj = raw as Record<string, unknown>;
  }
  const ratios = strList(obj.allowedRatios).filter((r): r is AspectRatioId =>
    RATIO_ORDER.includes(r as AspectRatioId)
  );
  const defaultRatio = RATIO_ORDER.includes(obj.defaultRatio as AspectRatioId)
    ? (obj.defaultRatio as AspectRatioId)
    : "";
  const defaultQuality = QUALITY_ORDER.includes(obj.defaultQuality as QualityLevel)
    ? (obj.defaultQuality as QualityLevel)
    : "";
  return {
    allowedStyleIds: strList(obj.allowedStyleIds),
    allowedRatios: ratios,
    allowedModelIds: strList(obj.allowedModelIds),
    defaultStyleId: typeof obj.defaultStyleId === "string" ? obj.defaultStyleId.trim() : "",
    defaultRatio,
    defaultModelId: typeof obj.defaultModelId === "string" ? obj.defaultModelId.trim() : "",
    defaultQuality,
  };
}

export function isAllowed<T extends string>(list: T[], value: T): boolean {
  return list.length === 0 || list.includes(value);
}

/** Filter `all` down to what the allow-list permits (keeps the order of `all`). */
export function filterAllowed<T extends { id: string }>(all: T[], allowed: string[]): T[] {
  return allowed.length === 0 ? all : all.filter((x) => allowed.includes(x.id));
}

/** First candidate that is in `available`, else the first available item, else "". */
export function pickDefault(candidates: Array<string | undefined | null>, available: string[]): string {
  for (const c of candidates) {
    if (c && available.includes(c)) return c;
  }
  return available[0] || "";
}
