import type {
  AspectRatioId,
  DepthLayer,
  GenerateRequestPayload,
  IndustryField,
  LayoutRegion,
} from "@/types/studio";
import { appendModifiers, renderTemplate } from "@/lib/prompt-compiler";
import { compileLayoutPrompt } from "@/lib/layout-presets";
import { defaultSceneTemplate, parseSceneFields } from "@/lib/scene";
import { isAllowed, parseCategoryConfig, type CategoryConfig } from "@/lib/category-config";
import { matchesIndustry, parseIndustryIds } from "@/lib/industry-scope";
import { getDb } from "./sqlite";

export interface CompiledGeneration {
  categoryId: string;
  categoryConfig: CategoryConfig;
  compiledPrompt: string;
  /** Human readable Chinese summary shown to the user instead of the raw prompt. */
  summaryZh: string;
  presetId: string;
  presetName: string;
  /** What we persist for Remix: client-facing values (option labels, typed text). */
  storedFieldValues: Record<string, string>;
  layoutRegions?: LayoutRegion[];
  styleId: string;
  negativePrompt: string;
  /** Subject image to send to /images/edits (standard mode only). */
  subject?: { uploadId: string; filePath: string; mimeType: string };
}

/** Prepended to the prompt when a subject image is attached, unless the scene defines its own. */
export const DEFAULT_SUBJECT_PROMPT =
  "Use the provided reference image as the main subject. Keep the subject's shape, proportions, colors and materials identical to the reference, and keep any logo or printed text that is already on it unchanged; do not redesign or restyle the subject. Create the surrounding scene, background, props, lighting and composition as described";

/** Allows the one subject change the user explicitly asked for. */
const SUBJECT_TEXT_EXCEPTION =
  "; the only permitted change to the subject is adding the requested text described below";

export type TextPlacement = "product" | "scene";

/**
 * Phrases in templates / style DNA that forbid text. When the user explicitly asks for text
 * they must not win over the request, so they are removed (watermarks stay forbidden).
 */
const NO_TEXT_PATTERNS: Array<[RegExp, string]> = [
  [/\b(?:strictly\s+)?(?:no|without)\s+(?:any\s+)?(?:text|typography|lettering|letters|words|captions?)\s+(?:or|and|,)\s+(?:any\s+)?watermarks?\b/gi, "no watermark"],
  [/\b(?:no|without)\s+watermarks?\s+(?:or|and|,)\s+(?:any\s+)?(?:text|typography|lettering|letters|words)\b/gi, "no watermark"],
  [/\b(?:strictly\s+)?(?:no|without)\s+(?:any\s+)?(?:text|typography|lettering|letters|words|captions?)(?:\s+or\s+letters)?\b/gi, ""],
  [/\btext[- ]free\b/gi, ""],
  [/\bleave\s+the\s+copy\s+unrendered\b/gi, ""],
];

export function stripNoTextDirectives(text: string): string {
  let out = text;
  for (const [re, rep] of NO_TEXT_PATTERNS) out = out.replace(re, rep);
  return out
    .replace(/\s*,\s*(?=[,.;])/g, "")
    .replace(/([,;])\s*([,;])/g, "$1")
    .replace(/\(\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;])/g, "$1")
    .replace(/([.,;])(?:\s*[.,;])+/g, "$1")
    .replace(/^[\s.,;]+/, "")
    .trim();
}

export function textDirective(text: string, placement: TextPlacement): string {
  const exact = `exactly as written, character for character, without translating or changing it, clearly legible`;
  return placement === "product"
    ? `Print the text "${text}" on the product itself (its label or packaging) as clean, well-aligned brand lettering, ${exact}. This overrides any earlier instruction to avoid text`
    : `Render the headline text "${text}" in the composition (not on the product), ${exact}, in clean commercial typography that suits the scene. This overrides any earlier instruction to avoid text`;
}

type CompileResult = { ok: true; data: CompiledGeneration } | { ok: false; error: string };

const DEPTHS: DepthLayer[] = ["foreground", "midground", "background", "text-overlay", "negative-space"];
const clamp = (n: unknown, min: number, max: number, fallback: number) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(Math.max(v, min), max) : fallback;
};

function resolveFieldValues(
  fields: IndustryField[],
  input: Record<string, string>
): { ok: true; values: Record<string, string>; display: Record<string, string> } | { ok: false; error: string } {
  const values: Record<string, string> = {};
  const display: Record<string, string> = {};

  for (const f of fields) {
    const raw = String(input[f.key] ?? "").trim().slice(0, 1000);

    if (f.type === "select" && f.options && f.options.length > 0) {
      // Client sends option labels; older records may still carry the raw value.
      const opt =
        f.options.find((o) => o.label === raw) ||
        f.options.find((o) => o.value === raw) ||
        f.options.find((o) => o.value === f.defaultValue);
      if (opt) {
        values[f.key] = opt.value;
        display[f.key] = opt.label;
      } else if (f.required) {
        return { ok: false, error: `请先选择必填项「${f.label}」` };
      }
      continue;
    }

    const val = raw || (f.defaultValue || "").trim();
    if (!val && f.required) {
      return { ok: false, error: `请先填写必填项「${f.label}」` };
    }
    if (val) {
      values[f.key] = val;
      display[f.key] = val;
    }
  }
  return { ok: true, values, display };
}

function sanitizeRegions(input: unknown): LayoutRegion[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 12).map((r, idx) => {
    const reg = (r || {}) as Partial<LayoutRegion>;
    return {
      id: String(reg.id || `reg-${idx}`).slice(0, 40),
      content: String(reg.content || "").slice(0, 300),
      depth: DEPTHS.includes(reg.depth as DepthLayer) ? (reg.depth as DepthLayer) : "midground",
      x: clamp(reg.x, 0, 100, 0),
      y: clamp(reg.y, 0, 100, 0),
      w: clamp(reg.w, 5, 100, 30),
      h: clamp(reg.h, 5, 100, 30),
    };
  });
}

/**
 * Build the final upstream prompt on the server. The client only sends the scene id and the
 * values the user typed/selected; templates, option fragments, style text and material style
 * DNA stay here. Category restrictions (styles / aspect ratios) are enforced here too.
 */
export function compileGenerationRequest(
  body: GenerateRequestPayload,
  userId: string,
  aspectRatio: AspectRatioId
): CompileResult {
  const db = getDb();
  const categoryId = String(body.categoryId || "");
  const category = db
    .prepare(
      "SELECT id, config_json FROM industry_categories WHERE id = ? AND enabled = 1 AND deleted_at IS NULL"
    )
    .get(categoryId) as { id: string; config_json: string } | undefined;
  if (!category) {
    return { ok: false, error: "类目已停用，请刷新页面" };
  }
  const categoryConfig = parseCategoryConfig(category.config_json);

  if (!isAllowed(categoryConfig.allowedRatios, aspectRatio)) {
    return { ok: false, error: "该类目不支持此画幅" };
  }

  const requestedStyle = String(body.styleId || "none");
  const style = db
    .prepare("SELECT id, prompt_suffix, industry_ids_json FROM style_presets WHERE id = ? AND enabled = 1")
    .get(requestedStyle) as { id: string; prompt_suffix: string; industry_ids_json: string } | undefined;
  if (!style) {
    return { ok: false, error: "风格已下架，请刷新页面" };
  }
  if (!matchesIndustry(parseIndustryIds(style.industry_ids_json), categoryId)) {
    return { ok: false, error: "该类目不支持此风格" };
  }

  const negativePrompt = String(body.negativePrompt || "").trim().slice(0, 300);
  const userDna = String(body.referenceStyleDna || "").trim().slice(0, 1500);

  if (body.mode === "pro") {
    if (body.subjectUploadId) {
      return { ok: false, error: "专业模式不支持主体图" };
    }
    const sceneSummary = String(body.proSceneSummary || "").trim().slice(0, 500);
    const regions = sanitizeRegions(body.layoutRegions);
    if (!sceneSummary && !regions.some((r) => r.content.trim())) {
      return { ok: false, error: "请至少添加一个区域并填写内容" };
    }
    const { rawPrompt, compiledSpatialText } = compileLayoutPrompt(sceneSummary, regions, aspectRatio);
    return {
      ok: true,
      data: {
        categoryId,
        categoryConfig,
        compiledPrompt: appendModifiers(compiledSpatialText, style.prompt_suffix, negativePrompt, userDna),
        summaryZh: rawPrompt.slice(0, 600),
        presetId: "pro-layout",
        presetName: "专业构图画板",
        storedFieldValues: { _proSceneSummary: sceneSummary },
        layoutRegions: regions,
        styleId: style.id,
        negativePrompt,
      },
    };
  }

  const scene = db
    .prepare(
      `SELECT id, industry, industry_ids_json, name, prompt_hint, fields_json, prompt_template, style_dna_en, subject_mode, subject_prompt
       FROM material_collections
       WHERE id = ? AND enabled = 1`
    )
    .get(String(body.sceneId || "")) as
    | {
        id: string;
        industry: string;
        industry_ids_json: string;
        name: string;
        prompt_hint: string;
        fields_json: string;
        prompt_template: string;
        style_dna_en: string;
        subject_mode: string;
        subject_prompt: string;
      }
    | undefined;

  if (!scene || !matchesIndustry(parseIndustryIds(scene.industry_ids_json, scene.industry), categoryId)) {
    return { ok: false, error: "场景已停用，请刷新页面" };
  }

  let presetName = scene.name;
  if (body.userPresetId) {
    const preset = db
      .prepare("SELECT name FROM user_presets WHERE id = ? AND user_id = ? AND scene_id = ?")
      .get(body.userPresetId, userId, scene.id) as { name: string } | undefined;
    if (preset) presetName = preset.name;
  }

  // ---- Subject image ----
  let subject: CompiledGeneration["subject"];
  const subjectId = String(body.subjectUploadId || "");
  if (subjectId) {
    if (scene.subject_mode !== "optional" && scene.subject_mode !== "required") {
      return { ok: false, error: "该场景不支持上传主体图" };
    }
    const up = db
      .prepare("SELECT id, file_path, mime_type FROM user_uploads WHERE id = ? AND user_id = ?")
      .get(subjectId, userId) as { id: string; file_path: string; mime_type: string } | undefined;
    if (!up) return { ok: false, error: "主体图不存在，请重新选择" };
    subject = { uploadId: up.id, filePath: up.file_path, mimeType: up.mime_type };
  } else if (scene.subject_mode === "required") {
    return { ok: false, error: "该场景需要先上传主体图（商品 / 人物照片）" };
  }

  const fields = parseSceneFields(scene.fields_json, scene.name, scene.prompt_hint);
  const resolved = resolveFieldValues(fields, body.fieldValues || {});
  if (!resolved.ok) return resolved;

  // ---- Text to add to the image (separate from the product description on purpose) ----
  const addText = String(body.addText || "").replace(/["“”]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  const placement: TextPlacement = addText && subject && body.textPlacement === "product" ? "product" : "scene";
  const noTextFilter = (t: string) => (addText ? stripNoTextDirectives(t) : t);

  let base = noTextFilter(
    renderTemplate(scene.prompt_template || defaultSceneTemplate(scene.name), fields, resolved.values)
  );
  if (addText) base = `${base.replace(/[\s.,;]+$/u, "")}. ${textDirective(addText, placement)}`;
  const dna = userDna || scene.style_dna_en || "";
  const withModifiers = appendModifiers(
    base,
    noTextFilter(style.prompt_suffix),
    negativePrompt,
    dna ? noTextFilter(dna) : undefined
  );
  const subjectHeader = subject
    ? (scene.subject_prompt.trim() || DEFAULT_SUBJECT_PROMPT).replace(/[\s.,;，。；:]+$/u, "") +
      (addText && placement === "product" ? SUBJECT_TEXT_EXCEPTION : "")
    : "";
  const compiledPrompt = subject ? `${subjectHeader}: ${withModifiers}` : withModifiers;

  const summaryParts = fields
    .filter((f) => resolved.display[f.key])
    .map((f) => `${f.label.replace(/（可选）|\(可选\)/g, "")}：${resolved.display[f.key]}`);
  const textSummary = addText
    ? [`添加文字：${addText}（${placement === "product" ? "印在商品上" : "作为画面标题"}）`]
    : [];
  const summaryZh = [scene.name, ...(subject ? ["使用上传的主体图"] : []), ...summaryParts, ...textSummary]
    .join("｜")
    .slice(0, 600);

  return {
    ok: true,
    data: {
      categoryId,
      categoryConfig,
      compiledPrompt,
      summaryZh,
      presetId: body.userPresetId ? String(body.userPresetId) : scene.id,
      presetName,
      // _addText / _textPlacement let Remix restore the text settings
      storedFieldValues: addText
        ? { ...resolved.display, _addText: addText, _textPlacement: placement }
        : resolved.display,
      styleId: style.id,
      negativePrompt,
      subject,
    },
  };
}
