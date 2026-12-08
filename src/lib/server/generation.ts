import type { AspectRatioId, LayoutRegion, QualityLevel, StudioMode } from "@/types/studio";
import { generateId, getDb, getTaskTimeoutMs } from "./sqlite";
import { deleteImageFile, readImageBuffer, saveImageBuffer } from "./storage";

export function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

function describeFetchError(err: unknown): string {
  if (err instanceof Error) {
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      return "上游接口响应超时";
    }
    return err.message;
  }
  return String(err);
}

async function enhancePromptWithChannel(
  baseUrl: string,
  apiKey: string,
  chatModel: string,
  prompt: string,
  industry: string,
  signal: AbortSignal
): Promise<string> {
  try {
    const res = await fetch(`${normalizeBaseUrl(baseUrl)}/chat/completions`, {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: chatModel || "gpt-4o-mini",
        temperature: 0.65,
        messages: [
          {
            role: "system",
            content:
              "You are an expert commercial art director and AI image prompt engineer. Rewrite and translate the user's image brief into a single, vivid, well-structured English image generation prompt optimized for modern image models. Preserve all spatial layout coordinates, depth layers, negative space requirements, subject-preservation instructions and style directives. Strict rules: (1) Any text the brief asks to render in the image (usually inside double quotes) must be kept verbatim inside double quotes, in its original language and characters - never translate, romanize, paraphrase or drop it, and keep where it should appear. (2) Do not add new restrictions or prohibitions that the brief does not contain - in particular never add 'no text', 'no lettering' or similar when the brief asks for text. (3) Do not invent brand names, logos or slogans. Output ONLY the final English prompt without explanations.",
          },
          { role: "user", content: `Industry: ${industry}\nBrief:\n${prompt}` },
        ],
      }),
    });
    if (!res.ok) return prompt;
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return json.choices?.[0]?.message?.content?.trim() || prompt;
  } catch {
    return prompt;
  }
}

interface UpstreamImage {
  buffer: Buffer;
  mimeType: string;
  revisedPrompt?: string;
}

/** Request body for one upstream call: JSON for /generations, multipart for /edits. */
type UpstreamBody = { kind: "json"; payload: Record<string, unknown> } | { kind: "form"; build: () => FormData };

async function callSingleGeneration(
  endpoint: string,
  apiKey: string,
  body: UpstreamBody,
  signal: AbortSignal
): Promise<UpstreamImage[]> {
  const response = await fetch(endpoint, {
    method: "POST",
    signal,
    // For multipart, fetch sets the Content-Type (with boundary) itself
    headers:
      body.kind === "json"
        ? { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` }
        : { Authorization: `Bearer ${apiKey}` },
    body: body.kind === "json" ? JSON.stringify(body.payload) : body.build(),
  });

  const text = await response.text();
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`上游返回非 JSON 响应 (HTTP ${response.status}): ${text.slice(0, 180)}`);
  }

  if (!response.ok) {
    const errObj = json.error as { message?: string } | string | undefined;
    const msg =
      typeof errObj === "string"
        ? errObj
        : errObj?.message || (json.message as string) || `HTTP ${response.status}`;
    throw new Error(msg);
  }

  const dataList = Array.isArray(json.data) ? json.data : [];
  if (dataList.length === 0) {
    throw new Error("上游未返回图片数据");
  }

  return Promise.all(
    dataList.map(async (item: Record<string, unknown>) => {
      const b64 = item.b64_json as string | undefined;
      const url = item.url as string | undefined;
      const revisedPrompt = item.revised_prompt as string | undefined;

      if (b64) {
        const cleanB64 = b64.includes(",") ? b64.split(",")[1] : b64;
        return { buffer: Buffer.from(cleanB64, "base64"), mimeType: "image/png", revisedPrompt };
      }
      if (url) {
        const res = await fetch(url, { signal });
        if (!res.ok) throw new Error(`下载上游图片失败 (HTTP ${res.status})`);
        const mimeType = res.headers.get("content-type") || "image/png";
        return { buffer: Buffer.from(await res.arrayBuffer()), mimeType, revisedPrompt };
      }
      throw new Error("上游返回缺少图片字段");
    })
  );
}

export interface GenerationJob {
  taskId: string;
  userId: string;
  baseUrl: string;
  apiKey: string;
  chatModel: string;
  modelId: string;
  modelDisplayName: string;
  unitPrice: number;
  count: number;
  aspectRatio: AspectRatioId;
  quality: QualityLevel;
  /** Upstream params resolved from the model's param config */
  upstreamQuality: string;
  upstreamSize: string;
  compiledPrompt: string;
  summaryZh: string;
  negativePrompt: string;
  categoryId: string;
  presetId: string;
  presetName: string;
  styleId: string;
  mode: StudioMode;
  storedFieldValues: Record<string, string>;
  layoutRegions?: LayoutRegion[];
  enhancePrompt: boolean;
  /** When set, the image is sent to /images/edits as the subject to keep. */
  subject?: { uploadId: string; filePath: string; mimeType: string };
}

interface SavedImage {
  id: string;
  filePath: string;
  mimeType: string;
  revisedPrompt?: string;
  createdAt: number;
}

/**
 * Settle a RUNNING task exactly once: write assets, refund failed images, mark final status.
 * Returns false when the task had already been settled (e.g. by the stale-task sweeper),
 * in which case the caller's saved files are removed and nothing is charged or refunded twice.
 */
function settleTask(
  job: Pick<GenerationJob, "taskId" | "userId" | "unitPrice" | "count">,
  saved: SavedImage[],
  errorMessage: string | null,
  assetRow?: (rec: SavedImage) => unknown[]
): boolean {
  const db = getDb();
  const succeeded = Math.min(job.count, saved.length);
  const failed = job.count - succeeded;
  const refund = failed * job.unitPrice;
  const status = succeeded === job.count ? "SUCCESS" : succeeded > 0 ? "PARTIAL" : "FAILED";
  const finishedAt = Date.now();

  db.exec("BEGIN IMMEDIATE");
  try {
    const claimed = db
      .prepare(
        `UPDATE generation_tasks
         SET status = ?, succeeded_count = ?, refunded_amount = ?, error_message = ?, finished_at = ?
         WHERE id = ? AND status IN ('PENDING', 'RUNNING')`
      )
      .run(status, succeeded, refund, errorMessage ? errorMessage.slice(0, 300) : null, finishedAt, job.taskId);

    if (Number(claimed.changes) === 0) {
      db.exec("ROLLBACK");
      for (const rec of saved) deleteImageFile(rec.filePath);
      return false;
    }

    if (assetRow) {
      const insert = db.prepare(
        `INSERT INTO image_assets
          (id, task_id, user_id, file_path, mime_type, raw_prompt, compiled_prompt, revised_prompt, negative_prompt,
           industry, preset_id, preset_name, aspect_ratio, resolved_size, quality, style_id, model_id,
           field_values_json, mode, layout_regions_json, favorite, created_at, subject_upload_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      );
      for (const rec of saved.slice(0, succeeded)) {
        insert.run(...(assetRow(rec) as unknown[]));
      }
    }

    if (refund > 0) {
      db.prepare(
        "UPDATE users SET credits = credits + ?, total_consumed = MAX(0, total_consumed - ?) WHERE id = ?"
      ).run(refund, refund, job.userId);
      const bal = db.prepare("SELECT credits FROM users WHERE id = ?").get(job.userId) as
        | { credits: number }
        | undefined;
      db.prepare(
        `INSERT INTO transactions (id, user_id, type, amount, balance_after, ref_id, remark, created_at)
         VALUES (?, ?, 'REFUND', ?, ?, ?, ?, ?)`
      ).run(
        generateId("txn"),
        job.userId,
        refund,
        bal?.credits ?? 0,
        job.taskId,
        succeeded === 0
          ? `生图失败全额退款 (${job.count} 张均未成功)`
          : `生图部分失败退款 (${failed}/${job.count} 张未成功)`,
        finishedAt
      );
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    for (const rec of saved) deleteImageFile(rec.filePath);
    throw err;
  }

  // Extra images beyond the requested count are never stored
  for (const rec of saved.slice(succeeded)) deleteImageFile(rec.filePath);
  return true;
}

export async function runGenerationTask(job: GenerationJob): Promise<void> {
  const timeoutMs = getTaskTimeoutMs();
  const signal = AbortSignal.timeout(timeoutMs);
  const saved: SavedImage[] = [];

  try {
    let finalPrompt = job.compiledPrompt;
    if (job.enhancePrompt) {
      finalPrompt = await enhancePromptWithChannel(
        job.baseUrl,
        job.apiKey,
        job.chatModel,
        finalPrompt,
        job.categoryId,
        signal
      );
    }

    let endpoint: string;
    let body: UpstreamBody;
    if (job.subject) {
      const subjectBuf = readImageBuffer(job.subject.filePath);
      if (!subjectBuf) throw new Error("主体图文件已丢失，请重新上传");
      const mime = job.subject.mimeType;
      const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
      endpoint = `${normalizeBaseUrl(job.baseUrl)}/images/edits`;
      body = {
        kind: "form",
        build: () => {
          const fd = new FormData();
          fd.append("model", job.modelId);
          fd.append("prompt", finalPrompt);
          fd.append("n", "1");
          if (job.upstreamSize) fd.append("size", job.upstreamSize);
          if (job.upstreamQuality) fd.append("quality", job.upstreamQuality);
          fd.append("image", new Blob([new Uint8Array(subjectBuf)], { type: mime }), `subject.${ext}`);
          return fd;
        },
      };
    } else {
      endpoint = `${normalizeBaseUrl(job.baseUrl)}/images/generations`;
      const payload: Record<string, unknown> = { model: job.modelId, prompt: finalPrompt, n: 1 };
      if (job.upstreamSize) payload.size = job.upstreamSize;
      if (job.upstreamQuality) payload.quality = job.upstreamQuality;
      body = { kind: "json", payload };
    }

    const settled = await Promise.allSettled(
      Array.from({ length: job.count }, () => callSingleGeneration(endpoint, job.apiKey, body, signal))
    );

    const errors: string[] = [];
    for (const item of settled) {
      if (item.status === "fulfilled") {
        for (const img of item.value) {
          const id = generateId("img");
          saved.push({
            id,
            filePath: saveImageBuffer(id, img.buffer, img.mimeType),
            mimeType: img.mimeType,
            revisedPrompt: img.revisedPrompt,
            createdAt: Date.now() + saved.length,
          });
        }
      } else {
        errors.push(describeFetchError(item.reason));
      }
    }

    settleTask(job, saved, errors[0] || null, (rec) => [
      rec.id,
      job.taskId,
      job.userId,
      rec.filePath,
      rec.mimeType,
      job.summaryZh,
      finalPrompt,
      rec.revisedPrompt || null,
      job.negativePrompt || null,
      job.categoryId,
      job.presetId,
      job.presetName,
      job.aspectRatio,
      job.upstreamSize || "auto",
      job.quality,
      job.styleId,
      job.modelDisplayName,
      JSON.stringify(job.storedFieldValues),
      job.mode,
      job.layoutRegions ? JSON.stringify(job.layoutRegions) : null,
      rec.createdAt,
      job.subject?.uploadId || null,
    ]);
  } catch (fatalErr) {
    // Unexpected crash: refund everything that wasn't delivered
    try {
      settleTask(job, [], describeFetchError(fatalErr) || "后台任务执行异常");
    } catch {
      // The stale-task sweeper will settle it later
    }
    for (const rec of saved) deleteImageFile(rec.filePath);
  }
}

/**
 * Fail and fully refund tasks that have been RUNNING for longer than the timeout plus a grace
 * period. Covers server restarts (the in-process job is gone) and any job that hangs.
 */
export function sweepStaleTasks(): number {
  const db = getDb();
  const cutoff = Date.now() - getTaskTimeoutMs() - 90_000;
  const stale = db
    .prepare(
      `SELECT id, user_id, requested_count, total_charged
       FROM generation_tasks
       WHERE status IN ('PENDING', 'RUNNING') AND created_at < ?`
    )
    .all(cutoff) as Array<{ id: string; user_id: string; requested_count: number; total_charged: number }>;

  let count = 0;
  for (const t of stale) {
    const unitPrice = t.requested_count > 0 ? Math.round(t.total_charged / t.requested_count) : 0;
    try {
      if (
        settleTask(
          { taskId: t.id, userId: t.user_id, unitPrice, count: t.requested_count },
          [],
          "任务超时或服务重启中断，已自动全额退款"
        )
      ) {
        count++;
      }
    } catch {
      // try again next sweep
    }
  }
  return count;
}

declare global {
  var __prismcraftSweeper: NodeJS.Timeout | undefined;
}

/** Start the periodic sweeper once per process. Safe to call many times. */
export function ensureTaskSweeper(): void {
  if (global.__prismcraftSweeper) return;
  try {
    sweepStaleTasks();
  } catch {
    // ignore
  }
  global.__prismcraftSweeper = setInterval(() => {
    try {
      sweepStaleTasks();
    } catch {
      // ignore
    }
  }, 60_000);
  global.__prismcraftSweeper.unref?.();
}
