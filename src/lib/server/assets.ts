import type { GeneratedImageRecord } from "@/types/studio";

export const ASSET_COLUMNS = `id, task_id, raw_prompt, compiled_prompt, revised_prompt, negative_prompt,
  industry, preset_id, preset_name, aspect_ratio, resolved_size, quality, style_id,
  model_id, field_values_json, mode, layout_regions_json, favorite, created_at, subject_upload_id`;

export interface AssetRow {
  id: string;
  task_id: string;
  raw_prompt: string;
  compiled_prompt: string;
  revised_prompt: string | null;
  negative_prompt: string | null;
  industry: string;
  preset_id: string;
  preset_name: string;
  aspect_ratio: string;
  resolved_size: string;
  quality: string;
  style_id: string;
  model_id: string;
  field_values_json: string;
  mode: string;
  layout_regions_json: string | null;
  favorite: number;
  created_at: number;
  subject_upload_id: string | null;
}

/**
 * Map a DB row to the client record. The final English prompt and the upstream-revised prompt
 * expose the scene templates, so they are only included for admins.
 */
export function mapAssetRow(r: AssetRow, isAdmin: boolean): GeneratedImageRecord {
  let fieldValues: Record<string, string> = {};
  let layoutRegions = undefined;
  try {
    fieldValues = JSON.parse(r.field_values_json || "{}");
  } catch {
    // ignore
  }
  if (r.layout_regions_json) {
    try {
      layoutRegions = JSON.parse(r.layout_regions_json);
    } catch {
      // ignore
    }
  }
  return {
    id: r.id,
    batchId: r.task_id,
    dataUrl: `/api/assets/${r.id}`,
    revisedPrompt: isAdmin ? r.revised_prompt || undefined : undefined,
    compiledPrompt: isAdmin ? r.compiled_prompt : undefined,
    rawPrompt: r.raw_prompt,
    negativePrompt: r.negative_prompt || undefined,
    industry: r.industry,
    presetId: r.preset_id,
    presetName: r.preset_name,
    aspectRatio: r.aspect_ratio as GeneratedImageRecord["aspectRatio"],
    resolvedSize: r.resolved_size,
    quality: r.quality as GeneratedImageRecord["quality"],
    styleId: r.style_id,
    model: r.model_id,
    fieldValues,
    mode: r.mode === "pro" ? "pro" : "standard",
    layoutRegions,
    subjectUploadId: r.subject_upload_id || undefined,
    favorite: r.favorite === 1,
    createdAt: r.created_at,
  };
}
