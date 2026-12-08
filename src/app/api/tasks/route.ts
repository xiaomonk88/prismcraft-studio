import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import type { GeneratedImageRecord } from "@/types/studio";
import { getDb } from "@/lib/server/sqlite";
import { ASSET_COLUMNS, mapAssetRow, type AssetRow } from "@/lib/server/assets";
import { ensureTaskSweeper } from "@/lib/server/generation";

export async function GET() {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  ensureTaskSweeper();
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
  const assetsByTask = new Map<string, GeneratedImageRecord[]>();
  const isAdmin = auth.user.role === "ADMIN";

  if (taskIds.length > 0) {
    const placeholders = taskIds.map(() => "?").join(",");
    const assetRows = db
      .prepare(
        `SELECT ${ASSET_COLUMNS}
         FROM image_assets
         WHERE user_id = ? AND task_id IN (${placeholders})
         ORDER BY created_at ASC`
      )
      .all(auth.user.id, ...taskIds) as unknown as AssetRow[];

    for (const r of assetRows) {
      const list = assetsByTask.get(r.task_id) || [];
      list.push(mapAssetRow(r, isAdmin));
      assetsByTask.set(r.task_id, list);
    }
  }

  // Fresh balance (refunds may have landed since the session was read)
  const bal = db.prepare("SELECT credits FROM users WHERE id = ?").get(auth.user.id) as
    | { credits: number }
    | undefined;

  return NextResponse.json({
    credits: bal?.credits ?? auth.user.credits,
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
