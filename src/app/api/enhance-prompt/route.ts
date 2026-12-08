import { NextRequest, NextResponse } from "next/server";

function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

export async function POST(request: NextRequest) {
  try {
    const { baseUrl, apiKey, chatModel, prompt, industry } = (await request.json()) as {
      baseUrl?: string;
      apiKey?: string;
      chatModel?: string;
      prompt?: string;
      industry?: string;
    };

    if (!baseUrl?.trim() || !apiKey?.trim() || !prompt?.trim()) {
      return NextResponse.json(
        { error: "缺少 API 配置或待润色的提示词" },
        { status: 400 }
      );
    }

    const endpoint = `${normalizeBaseUrl(baseUrl)}/chat/completions`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: chatModel?.trim() || "gpt-4o-mini",
        temperature: 0.7,
        messages: [
          {
            role: "system",
            content:
              "You are an expert commercial art director and AI image prompt engineer. Rewrite and translate the user's image brief into a single, vivid, well-structured English image generation prompt optimized for modern image models (like gpt-image-1, DALL-E 3, Flux). Preserve all key requirements (subject, industry context, composition, negative space for text if mentioned, lighting, materials, camera angle). Output ONLY the final English prompt without quotes, markdown, or explanations.",
          },
          {
            role: "user",
            content: `Industry context: ${industry || "general"}\nUser brief:\n${prompt.trim()}`,
          },
        ],
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json(
        { error: `提示词润色失败 (HTTP ${res.status}): ${text.slice(0, 180)}` },
        { status: 502 }
      );
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const enhanced = json.choices?.[0]?.message?.content?.trim();

    if (!enhanced) {
      return NextResponse.json({ error: "模型未返回润色结果" }, { status: 502 });
    }

    return NextResponse.json({ enhancedPrompt: enhanced });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "提示词润色请求失败" },
      { status: 500 }
    );
  }
}
