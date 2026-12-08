import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/server/crypto";
import { generateId, getDb } from "@/lib/server/sqlite";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, name, base_url, encrypted_api_key, chat_model, enabled, priority, created_at
       FROM api_channels
       ORDER BY priority ASC, created_at DESC`
    )
    .all() as Array<{
    id: string;
    name: string;
    base_url: string;
    encrypted_api_key: string;
    chat_model: string;
    enabled: number;
    priority: number;
    created_at: number;
  }>;

  return NextResponse.json({
    channels: rows.map((r) => {
      let maskedKey = "••••••••";
      try {
        maskedKey = maskSecret(decryptSecret(r.encrypted_api_key));
      } catch {
        // ignore decrypt error
      }
      return {
        id: r.id,
        name: r.name,
        baseUrl: r.base_url,
        maskedApiKey: maskedKey,
        chatModel: r.chat_model,
        enabled: r.enabled === 1,
        priority: r.priority,
        createdAt: r.created_at,
      };
    }),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      baseUrl?: string;
      apiKey?: string;
      chatModel?: string;
      priority?: number;
      enabled?: boolean;
    };

    const name = body.name?.trim() || "";
    const baseUrl = body.baseUrl?.trim() || "";
    const apiKey = body.apiKey?.trim() || "";
    const chatModel = body.chatModel?.trim() || "gpt-4o-mini";

    if (!name || !baseUrl || !apiKey) {
      return NextResponse.json(
        { error: "请完整填写渠道名称、Base URL 和 API Key" },
        { status: 400 }
      );
    }

    const id = generateId("chn");
    const encrypted = encryptSecret(apiKey);
    const priority = Math.max(1, Math.round(Number(body.priority) || 10));
    const enabled = body.enabled === false ? 0 : 1;
    const now = Date.now();

    const db = getDb();
    db.prepare(
      `INSERT INTO api_channels (id, name, base_url, encrypted_api_key, chat_model, enabled, priority, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, name, baseUrl, encrypted, chatModel, enabled, priority, now);

    return NextResponse.json({ id, ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "添加渠道失败" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      id?: string;
      name?: string;
      baseUrl?: string;
      apiKey?: string;
      chatModel?: string;
      priority?: number;
      enabled?: boolean;
    };

    if (!body.id) {
      return NextResponse.json({ error: "缺少渠道 ID" }, { status: 400 });
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM api_channels WHERE id = ?")
      .get(body.id) as
      | {
          id: string;
          name: string;
          base_url: string;
          encrypted_api_key: string;
          chat_model: string;
          enabled: number;
          priority: number;
        }
      | undefined;

    if (!existing) {
      return NextResponse.json({ error: "渠道不存在" }, { status: 404 });
    }

    const nextName = body.name?.trim() || existing.name;
    const nextUrl = body.baseUrl?.trim() || existing.base_url;
    const nextKey = body.apiKey?.trim()
      ? encryptSecret(body.apiKey.trim())
      : existing.encrypted_api_key;
    const nextChat = body.chatModel?.trim() || existing.chat_model;
    const nextEnabled =
      typeof body.enabled === "boolean" ? (body.enabled ? 1 : 0) : existing.enabled;
    const nextPriority =
      body.priority !== undefined ? Math.max(1, Math.round(Number(body.priority) || 10)) : existing.priority;

    db.prepare(
      `UPDATE api_channels
       SET name = ?, base_url = ?, encrypted_api_key = ?, chat_model = ?, enabled = ?, priority = ?
       WHERE id = ?`
    ).run(nextName, nextUrl, nextKey, nextChat, nextEnabled, nextPriority, body.id);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "更新渠道失败" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "缺少渠道 ID" }, { status: 400 });
  }

  const db = getDb();
  db.prepare("DELETE FROM api_channels WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
