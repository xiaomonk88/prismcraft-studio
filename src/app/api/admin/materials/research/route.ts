import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { decryptSecret } from "@/lib/server/crypto";
import { getDb, getSystemSettings } from "@/lib/server/sqlite";

export const maxDuration = 90;

const VALID_RATIOS = new Set(["1:1", "3:4", "4:3", "16:9", "9:16"]);

function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

async function tryLightweightWebSearch(query: string): Promise<string[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const html = await res.text();
    const snippets: string[] = [];
    const regex = /class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(html)) !== null && snippets.length < 5) {
      const clean = m[1]
        .replace(/<[^>]+>/g, " ")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/&#x27;/g, "'")
        .replace(/\s+/g, " ")
        .trim();
      if (clean.length > 20) snippets.push(clean);
    }
    return snippets;
  } catch {
    return [];
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      collectionId?: string;
      extraGuidance?: string;
      overrideModelId?: string;
      overrideChannelId?: string;
    };

    if (!body.collectionId) {
      return NextResponse.json({ error: "缺少细分场景 ID" }, { status: 400 });
    }

    const db = getDb();
    const scene = db
      .prepare(
        `SELECT c.id, c.industry, c.name, c.description, c.prompt_hint, c.default_aspect_ratio,
                cat.name as category_name
         FROM material_collections c
         LEFT JOIN industry_categories cat ON cat.id = c.industry
         WHERE c.id = ?`
      )
      .get(body.collectionId) as
      | {
          id: string;
          industry: string;
          name: string;
          description: string;
          prompt_hint: string;
          default_aspect_ratio: string;
          category_name: string | null;
        }
      | undefined;

    if (!scene) {
      return NextResponse.json({ error: "细分场景不存在" }, { status: 404 });
    }

    const sys = getSystemSettings();
    const targetChannelId =
      body.overrideChannelId?.trim() || sys.research_channel_id?.trim() || "";

    const channel = (targetChannelId
      ? db
          .prepare(
            "SELECT base_url, encrypted_api_key, chat_model FROM api_channels WHERE id = ? AND enabled = 1"
          )
          .get(targetChannelId)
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

    const usedModel =
      body.overrideModelId?.trim() ||
      sys.research_model_id?.trim() ||
      typedChannel.chat_model ||
      "gpt-4o-mini";

    // Attempt lightweight live web search for real-world platform creative specs
    const searchQuery = `${scene.name} ${scene.category_name || ""} commercial visual design layout guidelines best practices`;
    const webSnippets = await tryLightweightWebSearch(searchQuery);
    const usedWebSearch = webSnippets.length > 0;

    const webContextBlock = usedWebSearch
      ? `\nLive web search reference snippets:\n${webSnippets
          .map((s, i) => `${i + 1}. ${s}`)
          .join("\n")}\n`
      : "\n(No live web snippets available; rely on your deep up-to-date commercial design & platform advertising expertise.)\n";

    const apiKey = decryptSecret(typedChannel.encrypted_api_key);
    const endpoint = `${normalizeBaseUrl(typedChannel.base_url)}/chat/completions`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: usedModel,
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              "You are a world-class commercial creative director, platform performance-marketing visual strategist, and AI image prompt architect. Synthesize high-converting, platform-authentic visual design standards for an AI image generation studio. Always respond with valid raw JSON only (no markdown code fences).",
          },
          {
            role: "user",
            content: `Target Industry Category: ${scene.category_name || scene.industry}
Sub-Scene Name: ${scene.name}
Current Description: ${scene.description || "None"}
Extra Guidance from Admin: ${body.extraGuidance?.trim() || scene.prompt_hint || "None"}
${webContextBlock}
Please research and define the gold-standard commercial visual specification for "${scene.name}" so that when users generate images under this scene, the output looks unmistakably authentic, high-converting, and tailored to this exact platform/format.

Return raw JSON ONLY in this exact format:
{
  "recommendedAspectRatio": "one of: 1:1 | 3:4 | 4:3 | 16:9 | 9:16",
  "suggestedDescription": "一句简洁专业的中文场景简介（20-40字，面向前台用户）",
  "styleSummaryZh": "用简洁中文总结该细分场景的视觉规范（构图结构、主体占比、配色与对比度、文案/CTA留白区、平台避坑要点，70-130字）",
  "styleDnaEn": "A rich, concrete, reusable English visual style & layout directive (80-140 words) covering composition, framing, negative space for headlines/CTA, lighting, color grading, and commercial polish — ready to append directly to any image generation prompt."
}`,
          },
        ],
      }),
    });

    const rawText = await res.text();
    if (!res.ok) {
      return NextResponse.json(
        {
          error: `AI 检索提炼失败 (HTTP ${res.status})，当前模型「${usedModel}」：${rawText.slice(0, 180)}`,
        },
        { status: 502 }
      );
    }

    const json = JSON.parse(rawText) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim() || "";
    const cleaned = content.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();

    let styleSummaryZh = "已由 AI 行业检索自动生成视觉规范";
    let styleDnaEn = cleaned;
    let recommendedAspectRatio = scene.default_aspect_ratio;
    let suggestedDescription = scene.description;

    try {
      const parsed = JSON.parse(cleaned) as {
        recommendedAspectRatio?: string;
        suggestedDescription?: string;
        styleSummaryZh?: string;
        styleDnaEn?: string;
      };
      if (parsed.styleSummaryZh) styleSummaryZh = parsed.styleSummaryZh.trim();
      if (parsed.styleDnaEn) styleDnaEn = parsed.styleDnaEn.trim();
      if (parsed.recommendedAspectRatio && VALID_RATIOS.has(parsed.recommendedAspectRatio)) {
        recommendedAspectRatio = parsed.recommendedAspectRatio;
      }
      if (!scene.description?.trim() && parsed.suggestedDescription) {
        suggestedDescription = parsed.suggestedDescription.trim();
      }
    } catch {
      // keep raw cleaned text
    }

    const now = Date.now();
    db.prepare(
      `UPDATE material_collections
       SET description = ?, default_aspect_ratio = ?, style_summary_zh = ?, style_dna_en = ?,
           last_distilled_at = ?
       WHERE id = ?`
    ).run(
      suggestedDescription,
      recommendedAspectRatio,
      styleSummaryZh,
      styleDnaEn,
      now,
      body.collectionId
    );

    return NextResponse.json({
      ok: true,
      usedModel,
      usedWebSearch,
      recommendedAspectRatio,
      suggestedDescription,
      styleSummaryZh,
      styleDnaEn,
      lastDistilledAt: now,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "AI 检索提炼失败" },
      { status: 500 }
    );
  }
}
