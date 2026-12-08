import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { decryptSecret } from "@/lib/server/crypto";
import { getDb } from "@/lib/server/sqlite";
import { parseImageDataUrl } from "@/lib/server/storage";

export const maxDuration = 60;

function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const { images, industryLabel } = (await request.json()) as {
      images?: string[];
      industryLabel?: string;
    };

    if (!Array.isArray(images) || images.length === 0) {
      return NextResponse.json({ error: "请先上传至少 1 张参考样图" }, { status: 400 });
    }

    const validImages: string[] = [];
    for (const img of images.slice(0, 3)) {
      const parsed = parseImageDataUrl(img, 6 * 1024 * 1024);
      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      validImages.push(`data:${parsed.mimeType};base64,${parsed.buffer.toString("base64")}`);
    }

    const db = getDb();
    const channel = db
      .prepare(
        `SELECT base_url, encrypted_api_key, chat_model
         FROM api_channels
         WHERE enabled = 1
         ORDER BY priority ASC, created_at DESC
         LIMIT 1`
      )
      .get() as
      | { base_url: string; encrypted_api_key: string; chat_model: string }
      | undefined;

    if (!channel) {
      return NextResponse.json(
        { error: "管理员尚未配置可用的上游 API 渠道，暂无法进行样图分析" },
        { status: 503 }
      );
    }

    const apiKey = decryptSecret(channel.encrypted_api_key);
    const endpoint = `${normalizeBaseUrl(channel.base_url)}/chat/completions`;
    const model = channel.chat_model || "gpt-4o-mini";

    const contentParts: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: `Analyze the visual style of ${validImages.length > 1 ? "these reference sample images" : "this reference sample image"} for the "${industryLabel || "visual design"}" industry.
Extract ONLY the reusable visual DNA — NOT the specific literal subject — so I can apply this exact aesthetic to generate brand new images:
1. Color palette & color grading
2. Lighting & atmosphere
3. Composition & camera language
4. Texture & rendering finish

Return JSON ONLY in this exact format:
{
  "summaryZh": "用简洁中文总结提取到的视觉风格特点（40-80字）",
  "stylePrompt": "A cohesive, comma-separated English style directive (40-80 words) ready to append to any image generation prompt."
}`,
      },
      ...validImages.map((imgUrl) => ({
        type: "image_url",
        image_url: { url: imgUrl, detail: "low" },
      })),
    ];

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              "You are a senior visual director and AI image prompt engineer. Always respond with valid raw JSON without markdown fences.",
          },
          { role: "user", content: contentParts },
        ],
      }),
    });

    const rawText = await res.text();
    if (!res.ok) {
      return NextResponse.json(
        { error: `样图风格分析失败 (HTTP ${res.status}): ${rawText.slice(0, 160)}` },
        { status: 502 }
      );
    }

    const json = JSON.parse(rawText) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim() || "";
    const cleaned = content.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();

    try {
      const parsed = JSON.parse(cleaned) as { summaryZh?: string; stylePrompt?: string };
      return NextResponse.json({
        summaryZh: parsed.summaryZh || "已成功提取样图风格特征",
        stylePrompt: (parsed.stylePrompt || cleaned).trim(),
      });
    } catch {
      return NextResponse.json({
        summaryZh: "已提取样图视觉风格特征",
        stylePrompt: cleaned,
      });
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "样图分析失败" },
      { status: 500 }
    );
  }
}
