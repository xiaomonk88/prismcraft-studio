import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { getDb } from "@/lib/server/sqlite";
import { ensureTaskSweeper } from "@/lib/server/generation";

const PAGE_SIZE = 30;
const STATUSES = ["RUNNING", "SUCCESS", "PARTIAL", "FAILED"];

/** Admin: every user's generation tasks, newest first, with filters. */
export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  ensureTaskSweeper();

  const sp = request.nextUrl.searchParams;
  const status = sp.get("status") || "";
  const category = sp.get("category") || "";
  const q = (sp.get("q") || "").trim().toLowerCase();
  const page = Math.max(1, parseInt(sp.get("page") || "1", 10) || 1);

  const where: string[] = [];
  const params: unknown[] = [];
  if (STATUSES.includes(status)) {
    if (status === "RUNNING") where.push("t.status IN ('RUNNING', 'PENDING')");
    else {
      where.push("t.status = ?");
      params.push(status);
    }
  }
  if (category) {
    where.push("t.industry = ?");
    params.push(category);
  }
  if (q) {
    where.push("(LOWER(u.email) LIKE ? OR LOWER(u.username) LIKE ? OR t.id = ?)");
    params.push(`%${q}%`, `%${q}%`, q);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const db = getDb();
  const total = (
    db
      .prepare(`SELECT COUNT(*) as cnt FROM generation_tasks t LEFT JOIN users u ON u.id = t.user_id ${whereSql}`)
      .get(...params) as { cnt: number }
  ).cnt;

  const rows = db
    .prepare(
      `SELECT t.id, t.user_id, u.email, u.username, t.model_display_name, t.model_id, t.industry, t.preset_name,
              t.mode, t.aspect_ratio, t.quality, t.raw_prompt, t.status, t.requested_count, t.succeeded_count,
              t.total_charged, t.refunded_amount, t.error_message, t.created_at, t.finished_at
       FROM generation_tasks t
       LEFT JOIN users u ON u.id = t.user_id
       ${whereSql}
       ORDER BY t.created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, PAGE_SIZE, (page - 1) * PAGE_SIZE) as Array<Record<string, unknown>>;

  const ids = rows.map((r) => r.id as string);
  const assetsByTask = new Map<string, string[]>();
  if (ids.length) {
    const assetRows = db
      .prepare(
        `SELECT id, task_id FROM image_assets WHERE task_id IN (${ids.map(() => "?").join(",")}) ORDER BY created_at ASC`
      )
      .all(...ids) as Array<{ id: string; task_id: string }>;
    for (const a of assetRows) {
      const list = assetsByTask.get(a.task_id) || [];
      list.push(a.id);
      assetsByTask.set(a.task_id, list);
    }
  }

  // Last 24h summary
  const since = Date.now() - 24 * 3600 * 1000;
  const summaryRows = db
    .prepare(
      `SELECT status, COUNT(*) as cnt, SUM(total_charged - refunded_amount) as net
       FROM generation_tasks WHERE created_at >= ? GROUP BY status`
    )
    .all(since) as Array<{ status: string; cnt: number; net: number | null }>;
  const summary = { total: 0, running: 0, success: 0, partial: 0, failed: 0, netCredits: 0 };
  for (const r of summaryRows) {
    summary.total += r.cnt;
    summary.netCredits += r.net || 0;
    if (r.status === "RUNNING" || r.status === "PENDING") summary.running += r.cnt;
    else if (r.status === "SUCCESS") summary.success += r.cnt;
    else if (r.status === "PARTIAL") summary.partial += r.cnt;
    else if (r.status === "FAILED") summary.failed += r.cnt;
  }

  return NextResponse.json({
    total,
    page,
    pageSize: PAGE_SIZE,
    summary,
    tasks: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      userEmail: r.email || "(已删除用户)",
      username: r.username || "",
      modelDisplayName: r.model_display_name || r.model_id,
      industry: r.industry,
      presetName: r.preset_name,
      mode: r.mode,
      aspectRatio: r.aspect_ratio,
      quality: r.quality,
      rawPrompt: r.raw_prompt,
      status: r.status,
      requestedCount: r.requested_count,
      succeededCount: r.succeeded_count,
      totalCharged: r.total_charged,
      refundedAmount: r.refunded_amount,
      errorMessage: r.error_message || null,
      createdAt: r.created_at,
      finishedAt: r.finished_at || null,
      assetIds: assetsByTask.get(r.id as string) || [],
    })),
  });
}
