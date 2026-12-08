import { NextRequest, NextResponse } from "next/server";
import type { AspectRatioId, IndustryId, LayoutRegion, QualityLevel, StudioMode } from "@/types/studio";
import { requireUser } from "@/lib/server/auth";
import { decryptSecret } from "@/lib/server/crypto";
import { generateId, getDb } from "@/lib/server/sqlite";
import { saveImageBuffer } from "@/lib/server/storage";

export const maxDuration = 120;

const MAX_CONCURRENT_TASKS_PER_USER = 5;

interface GenerateRequestBody {
  modelPricingId: string;
  prompt: string;
  rawPrompt?: string;
  negativePrompt?: string;
  aspectRatio: AspectRatioId;
  quality: QualityLevel;
  count: number;
  industry: IndustryId;
  presetId: string;
  presetName: string;
  styleId: string;
  fieldValues?: Record<string, string>;
  mode?: StudioMode;
  layoutRegions?: LayoutRegion[];
  enhancePrompt?: boolean;
}

function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

function mapAspectRatioToSize(aspectRatio: AspectRatioId, model: string): string {
  const lower = model.toLowerCase();
  if (lower.includes("gpt-image")) {
    switch (aspectRatio) {
      case "16:9":
      case "4:3":
        return "1536x1024";
      case "9:16":
      case "3:4":
        return "1024x1536";
      case "1:1":
      default:
        return "1024x1024";
    }
  }
  if (lower.includes("dall-e-2")) return "1024x1024";

  switch (aspectRatio) {
    case "16:9":
    case "4:3":
      return "1792x1024";
    case "9:16":
    case "3:4":
      return "1024x1792";
    case "1:1":
    default:
      return "1024x1024";
  }
}

function mapQualityParam(quality: QualityLevel, model: string): string | undefined {
  const lower = model.toLowerCase();
  if (lower.includes("gpt-image")) {
    return quality === "standard" ? "medium" : "high";
  }
  if (lower.includes("dall-e-3")) {
    return quality === "standard" ? "standard" : "hd";
  }
  return undefined;
}

async function enhancePromptWithChannel(
  baseUrl: string,
  apiKey: string,
  chatModel: string,
  prompt: string,
  industry: string
): Promise<string> {
  try {
    const res = await fetch(`${normalizeBaseUrl(baseUrl)}/chat/completions`, {
      method: "POST",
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
              "You are an expert commercial art director and AI image prompt engineer. Rewrite and translate the user's image brief into a single, vivid, well-structured English image generation prompt optimized for modern image models. Preserve all spatial layout coordinates, depth layers, negative space requirements, and style directives. Output ONLY the final English prompt without quotes or explanations.",
          },
          {
            role: "user",
            content: `Industry: ${industry}\nBrief:\n${prompt}`,
          },
        ],
      }),
    });
    if (!res.ok) return prompt;
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return json.choices?.[0]?.message?.content?.trim() || prompt;
  } catch {
    return prompt;
  }
}

async function fetchImageBuffer(url: string): Promise<{ buffer: Buffer; mimeType: string }> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`下载上游图片失败 (HTTP ${res.status})`);
  }
  const mimeType = res.headers.get("content-type") || "image/png";
  const ab = await res.arrayBuffer();
  return { buffer: Buffer.from(ab), mimeType };
}

async function callSingleGeneration(
  endpoint: string,
  apiKey: string,
  payload: Record<string, unknown>
): Promise<Array<{ buffer: Buffer; mimeType: string; revisedPrompt?: string }>> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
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
        return {
          buffer: Buffer.from(cleanB64, "base64"),
          mimeType: "image/png",
          revisedPrompt,
        };
      }

      if (url) {
        const downloaded = await fetchImageBuffer(url);
        return { ...downloaded, revisedPrompt };
      }

      throw new Error("上游返回缺少图片字段");
    })
  );
}

interface BackgroundJobContext {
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
  body: GenerateRequestBody;
}

async function runGenerationTaskInBackground(ctx: BackgroundJobContext) {
  const db = getDb();
  const {
    taskId,
    userId,
    baseUrl,
    apiKey,
    chatModel,
    modelId,
    modelDisplayName,
    unitPrice,
    count,
    aspectRatio,
    quality,
    body,
  } = ctx;

  try {
    let finalPrompt = body.prompt.trim();
    if (body.enhancePrompt) {
      finalPrompt = await enhancePromptWithChannel(
        baseUrl,
        apiKey,
        chatModel,
        finalPrompt,
        body.industry || "general"
      );
    }

    const resolvedSize = mapAspectRatioToSize(aspectRatio, modelId);
    const qualityParam = mapQualityParam(quality, modelId);
    const endpoint = `${normalizeBaseUrl(baseUrl)}/images/generations`;

    const buildPayload = (n: number) => {
      const payload: Record<string, unknown> = {
        model: modelId,
        prompt: finalPrompt,
        n,
        size: resolvedSize,
      };
      if (qualityParam) payload.quality = qualityParam;
      return payload;
    };

    const generatedImages: Array<{ buffer: Buffer; mimeType: string; revisedPrompt?: string }> = [];
    const errors: string[] = [];

    if (count > 1) {
      const settled = await Promise.allSettled(
        Array.from({ length: count }, () =>
          callSingleGeneration(endpoint, apiKey, buildPayload(1))
        )
      );
      for (const item of settled) {
        if (item.status === "fulfilled") {
          generatedImages.push(...item.value);
        } else {
          errors.push(item.reason instanceof Error ? item.reason.message : String(item.reason));
        }
      }
    } else {
      try {
        const list = await callSingleGeneration(endpoint, apiKey, buildPayload(1));
        generatedImages.push(...list);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }

    const succeededCount = Math.min(count, generatedImages.length);
    const failedCount = Math.max(0, count - succeededCount);
    const refundAmount = failedCount * unitPrice;

    const savedRecords = generatedImages.map((img, idx) => {
      const assetId = generateId("img");
      const filePath = saveImageBuffer(assetId, img.buffer, img.mimeType);
      return {
        id: assetId,
        filePath,
        mimeType: img.mimeType,
        revisedPrompt: img.revisedPrompt,
        createdAt: Date.now() + idx,
      };
    });

    const taskStatus =
      succeededCount === count ? "SUCCESS" : succeededCount > 0 ? "PARTIAL" : "FAILED";
    const errorMessage =
      errors.length > 0 ? errors[0].slice(0, 300) : null;
    const finishedAt = Date.now();

    db.exec("BEGIN IMMEDIATE");
    try {
      for (const rec of savedRecords) {
        db.prepare(
          `INSERT INTO image_assets
            (id, task_id, user_id, file_path, mime_type, raw_prompt, compiled_prompt, revised_prompt, negative_prompt,
             industry, preset_id, preset_name, aspect_ratio, resolved_size, quality, style_id, model_id,
             field_values_json, mode, layout_regions_json, favorite, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
        ).run(
          rec.id,
          taskId,
          userId,
          rec.filePath,
          rec.mimeType,
          body.rawPrompt?.trim() || finalPrompt,
          finalPrompt,
          rec.revisedPrompt || null,
          body.negativePrompt?.trim() || null,
          body.industry || "freeform",
          body.presetId || "freeform-custom",
          body.presetName || "自由创作",
          aspectRatio,
          resolvedSize,
          quality,
          body.styleId || "none",
          modelDisplayName,
          JSON.stringify(body.fieldValues || {}),
          body.mode || "standard",
          body.layoutRegions ? JSON.stringify(body.layoutRegions) : null,
          rec.createdAt
        );
      }

      if (refundAmount > 0) {
        const curUser = db
          .prepare("SELECT credits FROM users WHERE id = ?")
          .get(userId) as { credits: number };
        const finalBalance = curUser.credits + refundAmount;

        db.prepare(
          "UPDATE users SET credits = credits + ?, total_consumed = MAX(0, total_consumed - ?) WHERE id = ?"
        ).run(refundAmount, refundAmount, userId);

        db.prepare(
          `INSERT INTO transactions (id, user_id, type, amount, balance_after, ref_id, remark, created_at)
           VALUES (?, ?, 'REFUND', ?, ?, ?, ?, ?)`
        ).run(
          generateId("txn"),
          userId,
          refundAmount,
          finalBalance,
          taskId,
          `生图失败自动退款 (${failedCount}/${count} 张未成功)`,
          finishedAt
        );
      }

      db.prepare(
        `UPDATE generation_tasks
         SET status = ?, succeeded_count = ?, refunded_amount = ?, error_message = ?, finished_at = ?
         WHERE id = ?`
      ).run(taskStatus, succeededCount, refundAmount, errorMessage, finishedAt, taskId);

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  } catch (fatalErr) {
    // Full safety refund on unexpected crash
    const msg = fatalErr instanceof Error ? fatalErr.message : "后台任务执行异常";
    const totalRefund = unitPrice * count;
    const finishedAt = Date.now();
    try {
      db.exec("BEGIN IMMEDIATE");
      if (totalRefund > 0) {
        const curUser = db
          .prepare("SELECT credits FROM users WHERE id = ?")
          .get(userId) as { credits: number } | undefined;
        if (curUser) {
          const nextBal = curUser.credits + totalRefund;
          db.prepare(
            "UPDATE users SET credits = credits + ?, total_consumed = MAX(0, total_consumed - ?) WHERE id = ?"
          ).run(totalRefund, totalRefund, userId);
          db.prepare(
            `INSERT INTO transactions (id, user_id, type, amount, balance_after, ref_id, remark, created_at)
             VALUES (?, ?, 'REFUND', ?, ?, ?, ?, ?)`
          ).run(
            generateId("txn"),
            userId,
            totalRefund,
            nextBal,
            taskId,
            "任务执行异常全额自动退款",
            finishedAt
          );
        }
      }
      db.prepare(
        `UPDATE generation_tasks
         SET status = 'FAILED', succeeded_count = 0, refunded_amount = ?, error_message = ?, finished_at = ?
         WHERE id = ?`
      ).run(totalRefund, msg.slice(0, 300), finishedAt, taskId);
      db.exec("COMMIT");
    } catch {
      try {
        db.exec("ROLLBACK");
      } catch {
        // ignore
      }
    }
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = getDb();

  try {
    const body = (await request.json()) as GenerateRequestBody;
    const count = Math.min(Math.max(Number(body.count) || 1, 1), 4);
    const quality: QualityLevel =
      body.quality === "standard" || body.quality === "ultra" ? body.quality : "hd";
    const aspectRatio: AspectRatioId = body.aspectRatio || "1:1";

    if (!body.modelPricingId) {
      return NextResponse.json({ error: "请先选择一个可用的生图模型" }, { status: 400 });
    }
    if (!body.prompt?.trim()) {
      return NextResponse.json({ error: "请输入提示词或场景参数" }, { status: 400 });
    }

    // Check concurrent running tasks limit per user
    const runningRow = db
      .prepare(
        `SELECT COUNT(*) as cnt FROM generation_tasks
         WHERE user_id = ? AND status IN ('PENDING', 'RUNNING')`
      )
      .get(auth.user.id) as { cnt: number };

    if (runningRow.cnt >= MAX_CONCURRENT_TASKS_PER_USER) {
      return NextResponse.json(
        {
          error: `当前已有 ${runningRow.cnt} 个任务正在生成中（单用户最多同时并行 ${MAX_CONCURRENT_TASKS_PER_USER} 个任务），请稍等任意任务完成后再提交`,
        },
        { status: 429 }
      );
    }

    // 1. Load model pricing & upstream channel
    const pricing = db
      .prepare(
        `SELECT m.id, m.display_name, m.model_id, m.price_standard, m.price_hd, m.price_ultra, m.enabled as m_enabled,
                c.id as channel_id, c.name as channel_name, c.base_url, c.encrypted_api_key, c.chat_model, c.enabled as c_enabled
         FROM model_pricings m
         INNER JOIN api_channels c ON c.id = m.channel_id
         WHERE m.id = ?`
      )
      .get(body.modelPricingId) as
      | {
          id: string;
          display_name: string;
          model_id: string;
          price_standard: number;
          price_hd: number;
          price_ultra: number;
          m_enabled: number;
          channel_id: string;
          channel_name: string;
          base_url: string;
          encrypted_api_key: string;
          chat_model: string;
          c_enabled: number;
        }
      | undefined;

    if (!pricing || pricing.m_enabled !== 1 || pricing.c_enabled !== 1) {
      return NextResponse.json(
        { error: "所选模型当前不可用或已被管理员下架，请切换其他模型" },
        { status: 400 }
      );
    }

    const unitPrice =
      quality === "standard"
        ? pricing.price_standard
        : quality === "ultra"
          ? pricing.price_ultra
          : pricing.price_hd;
    const totalCost = unitPrice * count;

    const apiKey = decryptSecret(pricing.encrypted_api_key);
    const taskId = generateId("tsk");
    const now = Date.now();
    const rawPromptText = (body.rawPrompt?.trim() || body.prompt.trim()).slice(0, 600);

    // 2. Atomic pre-deduction & RUNNING task creation
    let balanceAfterDeduct = 0;
    db.exec("BEGIN IMMEDIATE");
    try {
      const userRow = db
        .prepare("SELECT credits, status FROM users WHERE id = ?")
        .get(auth.user.id) as { credits: number; status: string } | undefined;

      if (!userRow || userRow.status !== "ACTIVE") {
        db.exec("ROLLBACK");
        return NextResponse.json({ error: "账号状态异常" }, { status: 403 });
      }

      if (userRow.credits < totalCost) {
        db.exec("ROLLBACK");
        return NextResponse.json(
          {
            error: `积分余额不足（本次需要 ${totalCost} 积分，当前剩余 ${userRow.credits} 积分），请先充值`,
            code: "INSUFFICIENT_CREDITS",
            required: totalCost,
            current: userRow.credits,
          },
          { status: 402 }
        );
      }

      balanceAfterDeduct = userRow.credits - totalCost;

      db.prepare(
        "UPDATE users SET credits = credits - ?, total_consumed = total_consumed + ? WHERE id = ?"
      ).run(totalCost, totalCost, auth.user.id);

      db.prepare(
        `INSERT INTO generation_tasks
          (id, user_id, model_pricing_id, model_id, model_display_name, industry, preset_name, mode,
           aspect_ratio, quality, raw_prompt, status, requested_count, succeeded_count, total_charged, refunded_amount, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'RUNNING', ?, 0, ?, 0, ?)`
      ).run(
        taskId,
        auth.user.id,
        pricing.id,
        pricing.model_id,
        pricing.display_name,
        body.industry || "freeform",
        body.presetName || "自由创作",
        body.mode || "standard",
        aspectRatio,
        quality,
        rawPromptText,
        count,
        totalCost,
        now
      );

      if (totalCost > 0) {
        db.prepare(
          `INSERT INTO transactions (id, user_id, type, amount, balance_after, ref_id, remark, created_at)
           VALUES (?, ?, 'CONSUME', ?, ?, ?, ?, ?)`
        ).run(
          generateId("txn"),
          auth.user.id,
          -totalCost,
          balanceAfterDeduct,
          taskId,
          `生图任务预扣：${pricing.display_name} (${quality.toUpperCase()} × ${count}张)`,
          now
        );
      }

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    // 3. Fire async background execution without blocking HTTP response!
    void runGenerationTaskInBackground({
      taskId,
      userId: auth.user.id,
      baseUrl: pricing.base_url,
      apiKey,
      chatModel: pricing.chat_model,
      modelId: pricing.model_id,
      modelDisplayName: pricing.display_name,
      unitPrice,
      count,
      aspectRatio,
      quality,
      body,
    });

    // 4. Return immediately (HTTP 202 Accepted)
    return NextResponse.json(
      {
        credits: balanceAfterDeduct,
        task: {
          id: taskId,
          modelId: pricing.model_id,
          modelDisplayName: pricing.display_name,
          industry: body.industry || "freeform",
          presetName: body.presetName || "自由创作",
          mode: body.mode || "standard",
          aspectRatio,
          quality,
          rawPrompt: rawPromptText,
          status: "RUNNING",
          requestedCount: count,
          succeededCount: 0,
          totalCharged: totalCost,
          refundedAmount: 0,
          createdAt: now,
          assets: [],
        },
      },
      { status: 202 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "创建生图任务失败" },
      { status: 500 }
    );
  }
}
