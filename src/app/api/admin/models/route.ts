import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { generateId, getDb } from "@/lib/server/sqlite";
import { parseParamConfig, sanitizeParamConfig } from "@/lib/model-config";
import { purgeFromCategoryConfigs } from "@/lib/server/category-store";
import { parseIndustryIds, sanitizeIndustryIds } from "@/lib/industry-scope";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT m.id, m.channel_id, m.display_name, m.model_id, m.price_standard, m.price_hd, m.price_ultra,
              m.enabled, m.sort_order, m.created_at, m.param_config_json, m.industry_ids_json, c.name as channel_name
       FROM model_pricings m
       LEFT JOIN api_channels c ON c.id = m.channel_id
       ORDER BY m.sort_order ASC, m.created_at DESC`
    )
    .all() as Array<{
    id: string;
    channel_id: string;
    display_name: string;
    model_id: string;
    price_standard: number;
    price_hd: number;
    price_ultra: number;
    enabled: number;
    sort_order: number;
    created_at: number;
    param_config_json: string;
    industry_ids_json: string;
    channel_name: string | null;
  }>;

  return NextResponse.json({
    models: rows.map((r) => ({
      id: r.id,
      channelId: r.channel_id,
      channelName: r.channel_name || "未知渠道",
      displayName: r.display_name,
      modelId: r.model_id,
      priceStandard: r.price_standard,
      priceHd: r.price_hd,
      priceUltra: r.price_ultra,
      enabled: r.enabled === 1,
      sortOrder: r.sort_order,
      createdAt: r.created_at,
      paramConfig: parseParamConfig(r.param_config_json, r.model_id),
      industryIds: parseIndustryIds(r.industry_ids_json),
    })),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      items?: Array<{
        channelId?: string;
        displayName?: string;
        modelId?: string;
        priceStandard?: number;
        priceHd?: number;
        priceUltra?: number;
        sortOrder?: number;
        enabled?: boolean;
        industryIds?: string[];
      }>;
      channelId?: string;
      displayName?: string;
      modelId?: string;
      priceStandard?: number;
      priceHd?: number;
      priceUltra?: number;
      sortOrder?: number;
      enabled?: boolean;
      industryIds?: string[];
    };

    const list = Array.isArray(body.items) && body.items.length > 0 ? body.items : [body];

    for (const item of list) {
      if (!item.channelId || !item.displayName?.trim() || !item.modelId?.trim()) {
        return NextResponse.json(
          { error: "每条记录都需填写所属渠道、前端展示名称和模型 ID" },
          { status: 400 }
        );
      }
    }

    const db = getDb();
    const stmt = db.prepare(
      `INSERT INTO model_pricings (id, channel_id, display_name, model_id, price_standard, price_hd, price_ultra, enabled, sort_order, industry_ids_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const createdIds: string[] = [];
    const now = Date.now();

    db.exec("BEGIN IMMEDIATE");
    try {
      list.forEach((item, idx) => {
        const id = generateId("mdl");
        stmt.run(
          id,
          item.channelId!,
          item.displayName!.trim(),
          item.modelId!.trim(),
          Math.max(0, Math.round(Number(item.priceStandard) || 0)),
          Math.max(0, Math.round(Number(item.priceHd) || 0)),
          Math.max(0, Math.round(Number(item.priceUltra) || 0)),
          item.enabled === false ? 0 : 1,
          Math.round(Number(item.sortOrder) || 10 + idx),
          JSON.stringify(sanitizeIndustryIds(item.industryIds)),
          now + idx
        );
        createdIds.push(id);
      });
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return NextResponse.json({ ids: createdIds, count: createdIds.length, ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "添加模型定价失败" },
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
      channelId?: string;
      displayName?: string;
      modelId?: string;
      priceStandard?: number;
      priceHd?: number;
      priceUltra?: number;
      sortOrder?: number;
      enabled?: boolean;
      paramConfig?: unknown;
      industryIds?: string[];
    };

    if (!body.id) {
      return NextResponse.json({ error: "缺少模型 ID" }, { status: 400 });
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM model_pricings WHERE id = ?")
      .get(body.id) as
      | {
          channel_id: string;
          display_name: string;
          model_id: string;
          price_standard: number;
          price_hd: number;
          price_ultra: number;
          enabled: number;
          sort_order: number;
          param_config_json: string;
          industry_ids_json: string;
        }
      | undefined;

    if (!existing) {
      return NextResponse.json({ error: "模型定价不存在" }, { status: 404 });
    }

    db.prepare(
      `UPDATE model_pricings
       SET channel_id = ?, display_name = ?, model_id = ?, price_standard = ?, price_hd = ?, price_ultra = ?, enabled = ?, sort_order = ?,
           param_config_json = ?, industry_ids_json = ?
       WHERE id = ?`
    ).run(
      body.channelId || existing.channel_id,
      body.displayName?.trim() || existing.display_name,
      body.modelId?.trim() || existing.model_id,
      body.priceStandard !== undefined
        ? Math.max(0, Math.round(Number(body.priceStandard) || 0))
        : existing.price_standard,
      body.priceHd !== undefined
        ? Math.max(0, Math.round(Number(body.priceHd) || 0))
        : existing.price_hd,
      body.priceUltra !== undefined
        ? Math.max(0, Math.round(Number(body.priceUltra) || 0))
        : existing.price_ultra,
      typeof body.enabled === "boolean" ? (body.enabled ? 1 : 0) : existing.enabled,
      body.sortOrder !== undefined ? Math.round(Number(body.sortOrder) || 10) : existing.sort_order,
      body.paramConfig !== undefined
        ? JSON.stringify(sanitizeParamConfig(body.paramConfig, body.modelId?.trim() || existing.model_id))
        : existing.param_config_json,
      body.industryIds !== undefined
        ? JSON.stringify(sanitizeIndustryIds(body.industryIds))
        : existing.industry_ids_json || "[]",
      body.id
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "更新模型定价失败" },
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
    return NextResponse.json({ error: "缺少模型 ID" }, { status: 400 });
  }

  const db = getDb();
  db.prepare("DELETE FROM model_pricings WHERE id = ?").run(id);
  purgeFromCategoryConfigs("model", id);
  return NextResponse.json({ ok: true });
}
