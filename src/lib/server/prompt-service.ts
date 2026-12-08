import type {
  AspectRatioId,
  DepthLayer,
  GenerateRequestPayload,
  IndustryField,
  IndustryPreset,
  LayoutRegion,
} from "@/types/studio";
import { compilePrompt, compileProPrompt } from "@/lib/prompt-compiler";
import { compileLayoutPrompt } from "@/lib/layout-presets";
import { defaultSceneTemplate, parseSceneFields } from "@/lib/scene";
import { STYLE_PRESETS } from "@/lib/styles";
import { getDb } from "./sqlite";

export interface CompiledGeneration {
  categoryId: string;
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
 * values the user typed/selected; templates, option fragments and material style DNA stay here.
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
      "SELECT id FROM industry_categories WHERE id = ? AND enabled = 1 AND deleted_at IS NULL"
    )
    .get(categoryId);
  if (!category) {
    return { ok: false, error: "所选行业类目不存在或已停用，请刷新页面" };
  }

  const styleId = STYLE_PRESETS.some((s) => s.id === body.styleId) ? body.styleId : "none";
  const negativePrompt = String(body.negativePrompt || "").trim().slice(0, 300);
  const userDna = String(body.referenceStyleDna || "").trim().slice(0, 1500);

  if (body.mode === "pro") {
    const sceneSummary = String(body.proSceneSummary || "").trim().slice(0, 500);
    const regions = sanitizeRegions(body.layoutRegions);
    if (!sceneSummary && !regions.some((r) => r.content.trim())) {
      return { ok: false, error: "请在专业画板中至少添加一个区域框并填写画面内容" };
    }
    const { rawPrompt, compiledSpatialText } = compileLayoutPrompt(sceneSummary, regions, aspectRatio);
    return {
      ok: true,
      data: {
        categoryId,
        compiledPrompt: compileProPrompt(compiledSpatialText, styleId, negativePrompt, userDna),
        summaryZh: rawPrompt.slice(0, 600),
        presetId: "pro-layout",
        presetName: "专业构图画板",
        storedFieldValues: { _proSceneSummary: sceneSummary },
        layoutRegions: regions,
        styleId,
        negativePrompt,
      },
    };
  }

  const scene = db
    .prepare(
      `SELECT id, name, prompt_hint, fields_json, prompt_template, style_dna_en, default_aspect_ratio, default_style_id
       FROM material_collections
       WHERE id = ? AND industry = ? AND enabled = 1`
    )
    .get(String(body.sceneId || ""), categoryId) as
    | {
        id: string;
        name: string;
        prompt_hint: string;
        fields_json: string;
        prompt_template: string;
        style_dna_en: string;
        default_aspect_ratio: string;
        default_style_id: string;
      }
    | undefined;

  if (!scene) {
    return { ok: false, error: "所选场景不存在或已停用，请刷新页面后重新选择" };
  }

  let presetName = scene.name;
  if (body.userPresetId) {
    const preset = db
      .prepare("SELECT name FROM user_presets WHERE id = ? AND user_id = ? AND scene_id = ?")
      .get(body.userPresetId, userId, scene.id) as { name: string } | undefined;
    if (preset) presetName = preset.name;
  }

  const fields = parseSceneFields(scene.fields_json, scene.name, scene.prompt_hint);
  const resolved = resolveFieldValues(fields, body.fieldValues || {});
  if (!resolved.ok) return resolved;

  const presetLike: IndustryPreset = {
    id: scene.id,
    industry: categoryId,
    name: scene.name,
    description: "",
    defaultAspectRatio: aspectRatio,
    defaultStyleId: styleId,
    defaultQuality: "hd",
    fields,
    promptTemplate: scene.prompt_template || defaultSceneTemplate(scene.name),
  };

  const { compiledPrompt } = compilePrompt(
    presetLike,
    resolved.values,
    styleId,
    negativePrompt,
    userDna || scene.style_dna_en || undefined
  );

  const summaryParts = fields
    .filter((f) => resolved.display[f.key])
    .map((f) => `${f.label.replace(/（可选）|\(可选\)/g, "")}：${resolved.display[f.key]}`);
  const summaryZh = [scene.name, ...summaryParts].join("｜").slice(0, 600);

  return {
    ok: true,
    data: {
      categoryId,
      compiledPrompt,
      summaryZh,
      presetId: body.userPresetId ? String(body.userPresetId) : scene.id,
      presetName,
      storedFieldValues: resolved.display,
      styleId,
      negativePrompt,
    },
  };
}
