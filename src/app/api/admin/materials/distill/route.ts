import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { decryptSecret } from "@/lib/server/crypto";
import { getDb, getSystemSettings } from "@/lib/server/sqlite";
import { readImageBuffer } from "@/lib/server/storage";

export const maxDuration = 90;

function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const { collectionId } = (await request.json()) as { collectionId?: string };
    if (!collectionId) {
      return NextResponse.json({ error: "缺少素材集 ID" }, { status: 400 });
    }

    const db = getDb();
    const col = db
      .prepare("SELECT id, industry, name, description, prompt_hint FROM material_collections WHERE id = ?")
      .get(collectionId) as
      | { id: string; industry: string; name: string; description: string; prompt_hint: string }
      | undefined;

    if (!col) {
      return NextResponse.json({ error: "素材集不存在" }, { status: 404 });
    }

    // Pick up to 6 representative images (primary starred images first)
    const items = db
      .prepare(
        `SELECT id, file_path, mime_type
         FROM material_items
         WHERE collection_id = ?
         ORDER BY is_primary DESC, created_at DESC
         LIMIT 6`
      )
      .all(collectionId) as Array<{ id: string; file_path: string; mime_type: string }>;

    if (items.length === 0) {
      return NextResponse.json({ error: "该素材集还没有上传样图，请先上传至少 1 张样图" }, { status: 400 });
    }

    const sys = getSystemSettings();
    const preferredChannelId = sys.research_channel_id?.trim();

    const channel = (preferredChannelId
      ? db
          .prepare(
            "SELECT base_url, encrypted_api_key, chat_model FROM api_channels WHERE id = ? AND enabled = 1"
          )
          .get(preferredChannelId)
      : undefined) ||
      (db
        .prepare(
          `SELECT base_url, encrypted_api_key, chat_model
           FROM api_channels
           WHERE enabled = 1
           ORDER BY priority ASC, created_at DESC
           LIMIT 1`
        )
        .get() as
        | { base_url: string; encrypted_api_key: string; chat_model: string }
        | undefined);

    if (!channel) {
      return NextResponse.json(
        { error: "请先在「API 渠道池」添加并启用至少一个上游渠道" },
        { status: 400 }
      );
    }

    const typedChannel = channel as {
      base_url: string;
      encrypted_api_key: string;
      chat_model: string;
    };

    const dataUrls: string[] = [];
    for (const item of items) {
      const buf = readImageBuffer(item.file_path);
      if (buf) {
        dataUrls.push(`data:${item.mime_type || "image/jpeg"};base64,${buf.toString("base64")}`);
      }
    }

    if (dataUrls.length === 0) {
      return NextResponse.json({ error: "本地素材文件读取失败" }, { status: 500 });
    }

    const apiKey = decryptSecret(typedChannel.encrypted_api_key);
    const endpoint = `${normalizeBaseUrl(typedChannel.base_url)}/chat/completions`;
    const model = sys.research_model_id?.trim() || typedChannel.chat_model || "gpt-4o-mini";

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.35,
        messages: [
          {
            role: "system",
            content:
              "You are a senior commercial art director and AI prompt architect. Analyze a curated reference library of sample images for a specific industry category and distill a reusable, high-precision Visual Style & Layout DNA. Always respond with valid raw JSON only.",
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Industry: ${col.industry}
Collection Name: ${col.name}
Collection Description: ${col.description || "N/A"}
Admin Hint: ${col.prompt_hint || "N/A"}

Analyze these ${dataUrls.length} curated reference images from this library. Extract the shared reusable visual standards (NOT literal brand names or random text):
1. Overall layout & structural pattern (e.g., itinerary nodes, Day 1/Day 2 cards, dotted route paths, negative space zones, framing)
2. Color palette, lighting & atmosphere
3. Illustration / photography medium, rendering finish & texture
4. Composition rules that make this style look commercial and consistent

Return raw JSON ONLY:
{
  "styleSummaryZh": "用简洁中文总结该素材库提炼出的版式、配色与质感规范（60-120字）",
  "styleDnaEn": "A rich, precise, reusable English style & layout directive (70-130 words) ready to steer image generation models whenever a user picks this category."
}`,
              },
              ...dataUrls.map((url) => ({
                type: "image_url",
                image_url: { url, detail: "low" },
              })),
            ],
          },
        ],
      }),
    });

    const rawText = await res.text();
    if (!res.ok) {
      return NextResponse.json(
        {
          error: `AI 提炼失败 (HTTP ${res.status})，请确认渠道的「辅助识图/润色模型」（当前: ${model}）支持识图：${rawText.slice(0, 160)}`,
        },
        { status: 502 }
      );
    }

    const json = JSON.parse(rawText) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim() || "";
    const cleaned = content.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();

    let styleSummaryZh = "已成功提炼本素材库的版式、色调与光影规范";
    let styleDnaEn = cleaned;
    try {
      const parsed = JSON.parse(cleaned) as {
        styleSummaryZh?: string;
        styleDnaEn?: string;
      };
      if (parsed.styleSummaryZh) styleSummaryZh = parsed.styleSummaryZh.trim();
      if (parsed.styleDnaEn) styleDnaEn = parsed.styleDnaEn.trim();
    } catch {
      // keep raw cleaned text
    }

    const now = Date.now();
    db.prepare(
      `UPDATE material_collections
       SET style_summary_zh = ?, style_dna_en = ?, last_distilled_at = ?, distilled_count = ?
       WHERE id = ?`
    ).run(styleSummaryZh, styleDnaEn, now, dataUrls.length, collectionId);

    return NextResponse.json({
      ok: true,
      styleSummaryZh,
      styleDnaEn,
      lastDistilledAt: now,
      distilledCount: dataUrls.length,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "AI 提炼请求失败" },
      { status: 500 }
    );
  }
}
