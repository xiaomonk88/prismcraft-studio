import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/sqlite";

export async function GET() {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = getDb();

  const tasks = db
    .prepare(
      `SELECT id, model_id, model_display_name, industry, preset_name, mode, aspect_ratio, quality,
              raw_prompt, status, requested_count, succeeded_count, total_charged, refunded_amount,
              error_message, created_at, finished_at
       FROM generation_tasks
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 50`
    )
    .all(auth.user.id) as Array<{
    id: string;
    model_id: string;
    model_display_name: string;
    industry: string;
    preset_name: string;
    mode: string;
    aspect_ratio: string;
    quality: string;
    raw_prompt: string;
    status: string;
    requested_count: number;
    succeeded_count: number;
    total_charged: number;
    refunded_amount: number;
    error_message: string | null;
    created_at: number;
    finished_at: number | null;
  }>;

  const taskIds = tasks.map((t) => t.id);
  const assetsByTask = new Map<string, Array<Record<string, unknown>>>();

  if (taskIds.length > 0) {
    const placeholders = taskIds.map(() => "?").join(",");
    const assetRows = db
      .prepare(
        `SELECT id, task_id, raw_prompt, compiled_prompt, revised_prompt, negative_prompt,
                industry, preset_id, preset_name, aspect_ratio, resolved_size, quality, style_id,
                model_id, field_values_json, mode, layout_regions_json, favorite, created_at
         FROM image_assets
         WHERE user_id = ? AND task_id IN (${placeholders})
         ORDER BY created_at ASC`
      )
      .all(auth.user.id, ...taskIds) as Array<{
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
    }>;

    for (const r of assetRows) {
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
      const list = assetsByTask.get(r.task_id) || [];
      list.push({
        id: r.id,
        batchId: r.task_id,
        dataUrl: `/api/assets/${r.id}`,
        revisedPrompt: r.revised_prompt || undefined,
        compiledPrompt: r.compiled_prompt,
        rawPrompt: r.raw_prompt,
        negativePrompt: r.negative_prompt || undefined,
        industry: r.industry,
        presetId: r.preset_id,
        presetName: r.preset_name,
        aspectRatio: r.aspect_ratio,
        resolvedSize: r.resolved_size,
        quality: r.quality,
        styleId: r.style_id,
        model: r.model_id,
        profileName: "云端服务",
        fieldValues,
        mode: r.mode || "standard",
        layoutRegions,
        favorite: r.favorite === 1,
        createdAt: r.created_at,
      });
      assetsByTask.set(r.task_id, list);
    }
  }

  return NextResponse.json({
    credits: auth.user.credits,
    tasks: tasks.map((t) => ({
      id: t.id,
      modelId: t.model_id,
      modelDisplayName: t.model_display_name || t.model_id,
      industry: t.industry,
      presetName: t.preset_name,
      mode: t.mode || "standard",
      aspectRatio: t.aspect_ratio || "1:1",
      quality: t.quality || "hd",
      rawPrompt: t.raw_prompt || "",
      status: t.status,
      requestedCount: t.requested_count,
      succeededCount: t.succeeded_count,
      totalCharged: t.total_charged,
      refundedAmount: t.refunded_amount,
      errorMessage: t.error_message || undefined,
      createdAt: t.created_at,
      finishedAt: t.finished_at || undefined,
      assets: assetsByTask.get(t.id) || [],
    })),
  });
}
