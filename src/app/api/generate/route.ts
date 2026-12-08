import { NextRequest, NextResponse } from "next/server";
import type { AspectRatioId, GenerateRequestPayload, QualityLevel } from "@/types/studio";
import { requireUser } from "@/lib/server/auth";
import { decryptSecret } from "@/lib/server/crypto";
import { generateId, getDb, getSystemSettings } from "@/lib/server/sqlite";
import { ensureTaskSweeper, runGenerationTask } from "@/lib/server/generation";
import { compileGenerationRequest } from "@/lib/server/prompt-service";
import { parseParamConfig, RATIO_ORDER } from "@/lib/model-config";
import { matchesIndustry, parseIndustryIds } from "@/lib/industry-scope";

const MAX_CONCURRENT_TASKS_PER_USER = 5;

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  ensureTaskSweeper();

  const db = getDb();

  try {
    const body = (await request.json()) as GenerateRequestPayload;
    const count = Math.min(Math.max(Math.round(Number(body.count)) || 1, 1), 4);
    const quality: QualityLevel =
      body.quality === "standard" || body.quality === "ultra" ? body.quality : "hd";
    const aspectRatio: AspectRatioId = RATIO_ORDER.includes(body.aspectRatio) ? body.aspectRatio : "1:1";

    if (!body.modelPricingId) {
      return NextResponse.json({ error: "请先选择一个可用的生图模型" }, { status: 400 });
    }

    // 1. Load model pricing & upstream channel
    const pricing = db
      .prepare(
        `SELECT m.id, m.display_name, m.model_id, m.price_standard, m.price_hd, m.price_ultra, m.enabled as m_enabled,
                m.param_config_json, m.industry_ids_json, c.base_url, c.encrypted_api_key, c.chat_model, c.enabled as c_enabled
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
          param_config_json: string;
          industry_ids_json: string;
          base_url: string;
          encrypted_api_key: string;
          chat_model: string;
          c_enabled: number;
        }
      | undefined;

    if (!pricing || pricing.m_enabled !== 1 || pricing.c_enabled !== 1) {
      return NextResponse.json(
        { error: "模型不可用，请换一个" },
        { status: 400 }
      );
    }

    const paramConfig = parseParamConfig(pricing.param_config_json, pricing.model_id);
    const tier = paramConfig.tiers[quality];
    if (!tier.enabled) {
      return NextResponse.json(
        { error: "该模型不支持此清晰度" },
        { status: 400 }
      );
    }

    // 2. Build the final prompt on the server
    const compiled = compileGenerationRequest(body, auth.user.id, aspectRatio);
    if (!compiled.ok) {
      return NextResponse.json({ error: compiled.error }, { status: 400 });
    }
    const c = compiled.data;
    if (!matchesIndustry(parseIndustryIds(pricing.industry_ids_json), c.categoryId)) {
      return NextResponse.json(
        { error: "该类目不支持此模型" },
        { status: 400 }
      );
    }

    if (c.subject && !paramConfig.supportsEdit) {
      return NextResponse.json(
        { error: "该模型不支持主体图" },
        { status: 400 }
      );
    }
    // Optional surcharge per image when a subject image is used (admin setting, default 0)
    const subjectExtra = c.subject
      ? Math.max(0, parseInt(getSystemSettings().subject_extra_credits || "0", 10) || 0)
      : 0;
    const unitPrice =
      (quality === "standard"
        ? pricing.price_standard
        : quality === "ultra"
          ? pricing.price_ultra
          : pricing.price_hd) + subjectExtra;
    const totalCost = unitPrice * count;
    const apiKey = decryptSecret(pricing.encrypted_api_key);
    const taskId = generateId("tsk");
    const now = Date.now();

    // 3. Atomic: concurrency check + balance check + pre-deduction + task creation
    let balanceAfterDeduct = 0;
    db.exec("BEGIN IMMEDIATE");
    try {
      const runningRow = db
        .prepare(
          `SELECT COUNT(*) as cnt FROM generation_tasks
           WHERE user_id = ? AND status IN ('PENDING', 'RUNNING')`
        )
        .get(auth.user.id) as { cnt: number };

      if (runningRow.cnt >= MAX_CONCURRENT_TASKS_PER_USER) {
        db.exec("ROLLBACK");
        return NextResponse.json(
          {
            error: `最多同时 ${MAX_CONCURRENT_TASKS_PER_USER} 个任务，请稍后再提交`,
          },
          { status: 429 }
        );
      }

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
           aspect_ratio, quality, raw_prompt, status, requested_count, succeeded_count, total_charged, refunded_amount, created_at,
           subject_upload_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'RUNNING', ?, 0, ?, 0, ?, ?)`
      ).run(
        taskId,
        auth.user.id,
        pricing.id,
        pricing.model_id,
        pricing.display_name,
        c.categoryId,
        c.presetName,
        body.mode === "pro" ? "pro" : "standard",
        aspectRatio,
        quality,
        c.summaryZh,
        count,
        totalCost,
        now,
        c.subject?.uploadId || null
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
          `生图任务预扣：${pricing.display_name} (${quality.toUpperCase()} × ${count}张${c.subject ? "，含主体图" : ""})`,
          now
        );
      }

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    // 4. Run upstream generation in the background; settlement is idempotent and
    //    the sweeper refunds the task if this process dies before it finishes.
    void runGenerationTask({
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
      upstreamQuality: tier.quality,
      upstreamSize: paramConfig.sizes[aspectRatio],
      compiledPrompt: c.compiledPrompt,
      summaryZh: c.summaryZh,
      negativePrompt: c.negativePrompt,
      categoryId: c.categoryId,
      presetId: c.presetId,
      presetName: c.presetName,
      styleId: c.styleId,
      mode: body.mode === "pro" ? "pro" : "standard",
      storedFieldValues: c.storedFieldValues,
      layoutRegions: c.layoutRegions,
      enhancePrompt: Boolean(body.enhancePrompt),
      subject: c.subject,
    });

    return NextResponse.json(
      {
        credits: balanceAfterDeduct,
        task: {
          id: taskId,
          modelId: pricing.model_id,
          modelDisplayName: pricing.display_name,
          industry: c.categoryId,
          presetName: c.presetName,
          mode: body.mode === "pro" ? "pro" : "standard",
          aspectRatio,
          quality,
          rawPrompt: c.summaryZh,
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
