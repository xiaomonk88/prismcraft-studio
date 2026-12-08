import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { decryptSecret } from "@/lib/server/crypto";
import { getDb } from "@/lib/server/sqlite";

function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      channelId?: string;
      baseUrl?: string;
      apiKey?: string;
    };

    let baseUrl = body.baseUrl?.trim() || "";
    let apiKey = body.apiKey?.trim() || "";

    if (body.channelId && (!baseUrl || !apiKey)) {
      const db = getDb();
      const ch = db
        .prepare("SELECT base_url, encrypted_api_key FROM api_channels WHERE id = ?")
        .get(body.channelId) as { base_url: string; encrypted_api_key: string } | undefined;
      if (ch) {
        baseUrl = baseUrl || ch.base_url;
        apiKey = apiKey || decryptSecret(ch.encrypted_api_key);
      }
    }

    if (!baseUrl || !apiKey) {
      return NextResponse.json(
        { ok: false, error: "请填写 Base URL 和 API Key" },
        { status: 400 }
      );
    }

    const endpoint = `${normalizeBaseUrl(baseUrl)}/models`;
    const startedAt = Date.now();
    const res = await fetch(endpoint, {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const latencyMs = Date.now() - startedAt;

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json({
        ok: false,
        error: `连接失败 (HTTP ${res.status}): ${text.slice(0, 180)}`,
        latencyMs,
      });
    }

    const data = (await res.json()) as { data?: Array<{ id?: string }> };
    const models = Array.isArray(data.data)
      ? data.data.map((m) => m.id).filter((id): id is string => Boolean(id))
      : [];

    const imageModels = models.filter((id) =>
      /(image|dall-e|flux|imagen|mj|midjourney|ideogram|sdxl|recraft|kolors|cogview|banana|grok.*img|wanx|jimeng|seedream)/i.test(id)
    );

    return NextResponse.json({
      ok: true,
      latencyMs,
      totalModels: models.length,
      imageModels,
      allModels: models,
    });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      error: error instanceof Error ? error.message : "网络请求失败，请检查 Base URL",
    });
  }
}
