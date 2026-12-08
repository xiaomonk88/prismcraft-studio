import type { AspectRatioId, QualityLevel } from "@/types/studio";

/**
 * Per-model upstream parameter configuration.
 *
 * Each quality tier the user can pick (标准 / 高清 / 超清) maps to concrete upstream
 * parameters. A tier that would send exactly the same request as another tier should be
 * disabled, otherwise users pay a higher price for an identical result.
 */
export interface ModelTierConfig {
  enabled: boolean;
  /** Value sent as the upstream `quality` param. Empty string = do not send the param. */
  quality: string;
}

export interface ModelParamConfig {
  tiers: Record<QualityLevel, ModelTierConfig>;
  /** Upstream `size` param per aspect ratio, e.g. "1024x1536". Empty string = do not send. */
  sizes: Record<AspectRatioId, string>;
  /**
   * Model accepts an input image via /v1/images/edits (used for 主体图 / product photos).
   * Only models with this flag are offered when the user attaches a subject image.
   */
  supportsEdit: boolean;
}

export const QUALITY_ORDER: QualityLevel[] = ["standard", "hd", "ultra"];
export const RATIO_ORDER: AspectRatioId[] = ["1:1", "3:4", "4:3", "16:9", "9:16"];

export function defaultParamConfig(modelId: string): ModelParamConfig {
  const lower = modelId.toLowerCase();

  if (lower.includes("gpt-image")) {
    return {
      tiers: {
        standard: { enabled: true, quality: "medium" },
        hd: { enabled: true, quality: "high" },
        // gpt-image has no tier above "high"; keep disabled until the admin maps it to something real
        ultra: { enabled: false, quality: "high" },
      },
      sizes: {
        "1:1": "1024x1024",
        "3:4": "1024x1536",
        "9:16": "1024x1536",
        "4:3": "1536x1024",
        "16:9": "1536x1024",
      },
      supportsEdit: true,
    };
  }

  if (lower.includes("dall-e-3")) {
    return {
      tiers: {
        standard: { enabled: true, quality: "standard" },
        hd: { enabled: true, quality: "hd" },
        ultra: { enabled: false, quality: "hd" },
      },
      sizes: {
        "1:1": "1024x1024",
        "3:4": "1024x1792",
        "9:16": "1024x1792",
        "4:3": "1792x1024",
        "16:9": "1792x1024",
      },
      supportsEdit: false,
    };
  }

  if (lower.includes("dall-e-2")) {
    return {
      tiers: {
        standard: { enabled: true, quality: "" },
        hd: { enabled: false, quality: "" },
        ultra: { enabled: false, quality: "" },
      },
      sizes: { "1:1": "1024x1024", "3:4": "1024x1024", "9:16": "1024x1024", "4:3": "1024x1024", "16:9": "1024x1024" },
      supportsEdit: false,
    };
  }

  // Unknown model: we don't know any quality knob, so only one tier is honest by default.
  return {
    tiers: {
      standard: { enabled: true, quality: "" },
      hd: { enabled: false, quality: "" },
      ultra: { enabled: false, quality: "" },
    },
    sizes: {
      "1:1": "1024x1024",
      "3:4": "1024x1792",
      "9:16": "1024x1792",
      "4:3": "1792x1024",
      "16:9": "1792x1024",
    },
    supportsEdit: false,
  };
}

/** Parse stored JSON and merge it over the defaults so missing keys are always filled. */
export function parseParamConfig(json: string | null | undefined, modelId: string): ModelParamConfig {
  const base = defaultParamConfig(modelId);
  if (!json) return base;
  try {
    const parsed = JSON.parse(json) as Partial<ModelParamConfig>;
    for (const q of QUALITY_ORDER) {
      const t = parsed.tiers?.[q];
      if (t) {
        base.tiers[q] = {
          enabled: Boolean(t.enabled),
          quality: typeof t.quality === "string" ? t.quality.trim() : "",
        };
      }
    }
    for (const r of RATIO_ORDER) {
      const v = parsed.sizes?.[r];
      if (typeof v === "string") base.sizes[r] = v.trim();
    }
    if (typeof parsed.supportsEdit === "boolean") base.supportsEdit = parsed.supportsEdit;
  } catch {
    // fall back to defaults
  }
  // At least one tier must stay enabled
  if (!QUALITY_ORDER.some((q) => base.tiers[q].enabled)) {
    base.tiers.standard.enabled = true;
  }
  return base;
}

export function sanitizeParamConfig(input: unknown, modelId: string): ModelParamConfig {
  return parseParamConfig(JSON.stringify(input ?? {}), modelId);
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** "1024x1536" -> "2:3". Returns null when the size string is not WxH. */
export function sizeToRatioLabel(size: string): string | null {
  const m = /^(\d+)\s*x\s*(\d+)$/i.exec(size.trim());
  if (!m) return null;
  const w = Number(m[1]);
  const h = Number(m[2]);
  if (!w || !h) return null;
  const g = gcd(w, h);
  return `${w / g}:${h / g}`;
}
