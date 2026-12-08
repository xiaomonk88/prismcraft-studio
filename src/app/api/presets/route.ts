import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { generateId, getDb } from "@/lib/server/sqlite";
import { matchesIndustry, parseIndustryIds } from "@/lib/industry-scope";

const MAX_PRESETS_PER_USER = 50;

export interface UserPresetDto {
  id: string;
  categoryId: string;
  sceneId: string;
  name: string;
  fieldValues: Record<string, string>;
  params: { aspectRatio?: string; quality?: string; styleId?: string; negativePrompt?: string };
  createdAt: number;
}

export async function GET() {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  const rows = getDb()
    .prepare(
      `SELECT id, category_id, scene_id, name, field_values_json, params_json, created_at
       FROM user_presets WHERE user_id = ? ORDER BY created_at ASC`
    )
    .all(auth.user.id) as Array<{
    id: string;
    category_id: string;
    scene_id: string;
    name: string;
    field_values_json: string;
    params_json: string;
    created_at: number;
  }>;

  const safeParse = (s: string) => {
    try {
      return JSON.parse(s || "{}");
    } catch {
      return {};
    }
  };

  const presets: UserPresetDto[] = rows.map((r) => ({
    id: r.id,
    categoryId: r.category_id,
    sceneId: r.scene_id,
    name: r.name,
    fieldValues: safeParse(r.field_values_json),
    params: safeParse(r.params_json),
    createdAt: r.created_at,
  }));
  return NextResponse.json({ presets });
}

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  try {
    const body = (await request.json()) as Partial<UserPresetDto>;
    const name = String(body.name || "").trim().slice(0, 30);
    if (!name) {
      return NextResponse.json({ error: "请输入模板名称" }, { status: 400 });
    }

    const db = getDb();
    const categoryId = String(body.categoryId || "");
    const scene = db
      .prepare("SELECT id, industry, industry_ids_json FROM material_collections WHERE id = ? AND enabled = 1")
      .get(String(body.sceneId || "")) as
      | { id: string; industry: string; industry_ids_json: string }
      | undefined;
    if (!scene || !matchesIndustry(parseIndustryIds(scene.industry_ids_json, scene.industry), categoryId)) {
      return NextResponse.json({ error: "所选场景不存在或已停用" }, { status: 400 });
    }

    const countRow = db
      .prepare("SELECT COUNT(*) as cnt FROM user_presets WHERE user_id = ?")
      .get(auth.user.id) as { cnt: number };
    if (countRow.cnt >= MAX_PRESETS_PER_USER) {
      return NextResponse.json(
        { error: `每个账号最多保存 ${MAX_PRESETS_PER_USER} 个模板，请先删除不用的模板` },
        { status: 400 }
      );
    }

    const fieldValues: Record<string, string> = {};
    for (const [k, v] of Object.entries(body.fieldValues || {})) {
      if (typeof v === "string") fieldValues[k.slice(0, 40)] = v.slice(0, 1000);
    }
    const p = body.params || {};
    const params = {
      aspectRatio: typeof p.aspectRatio === "string" ? p.aspectRatio.slice(0, 8) : undefined,
      quality: typeof p.quality === "string" ? p.quality.slice(0, 10) : undefined,
      styleId: typeof p.styleId === "string" ? p.styleId.slice(0, 40) : undefined,
      negativePrompt: typeof p.negativePrompt === "string" ? p.negativePrompt.slice(0, 300) : undefined,
    };

    const id = generateId("upr");
    const now = Date.now();
    db.prepare(
      `INSERT INTO user_presets (id, user_id, category_id, scene_id, name, field_values_json, params_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, auth.user.id, body.categoryId, body.sceneId, name, JSON.stringify(fieldValues), JSON.stringify(params), now);

    const preset: UserPresetDto = {
      id,
      categoryId: String(body.categoryId),
      sceneId: String(body.sceneId),
      name,
      fieldValues,
      params,
      createdAt: now,
    };
    return NextResponse.json({ preset });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "保存模板失败" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "缺少模板 ID" }, { status: 400 });
  }
  getDb().prepare("DELETE FROM user_presets WHERE id = ? AND user_id = ?").run(id, auth.user.id);
  return NextResponse.json({ ok: true });
}
