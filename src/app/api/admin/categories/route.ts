import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { generateId, getDb } from "@/lib/server/sqlite";
import { parseCategoryConfig } from "@/lib/category-config";
import { matchesIndustry, parseIndustryIds } from "@/lib/industry-scope";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.short_name, c.description, c.icon, c.enabled, c.sort_order, c.created_at, c.config_json
       FROM industry_categories c
       WHERE c.deleted_at IS NULL
       ORDER BY c.sort_order ASC, c.created_at ASC`
    )
    .all() as Array<{
    id: string;
    name: string;
    short_name: string;
    description: string;
    icon: string;
    enabled: number;
    sort_order: number;
    created_at: number;
    config_json: string;
  }>;

  const sceneRows = db
    .prepare("SELECT industry, industry_ids_json FROM material_collections")
    .all() as Array<{ industry: string; industry_ids_json: string }>;
  const styleRows = db
    .prepare("SELECT industry_ids_json FROM style_presets")
    .all() as Array<{ industry_ids_json: string }>;
  const layoutRows = db
    .prepare("SELECT industry, industry_ids_json FROM layout_presets")
    .all() as Array<{ industry: string; industry_ids_json: string }>;
  const modelRows = db
    .prepare("SELECT industry_ids_json FROM model_pricings")
    .all() as Array<{ industry_ids_json: string }>;

  const sceneScopes = sceneRows.map((r) => parseIndustryIds(r.industry_ids_json, r.industry));
  const styleScopes = styleRows.map((r) => parseIndustryIds(r.industry_ids_json));
  const layoutScopes = layoutRows.map((r) => parseIndustryIds(r.industry_ids_json, r.industry));
  const modelScopes = modelRows.map((r) => parseIndustryIds(r.industry_ids_json));

  return NextResponse.json({
    categories: rows.map((r) => ({
      id: r.id,
      name: r.name,
      shortName: r.short_name,
      description: r.description,
      icon: r.icon,
      enabled: r.enabled === 1,
      sortOrder: r.sort_order,
      sceneCount: sceneScopes.filter((s) => matchesIndustry(s, r.id)).length,
      styleCount: styleScopes.filter((s) => matchesIndustry(s, r.id)).length,
      layoutCount: layoutScopes.filter((s) => matchesIndustry(s, r.id)).length,
      modelCount: modelScopes.filter((s) => matchesIndustry(s, r.id)).length,
      createdAt: r.created_at,
      config: parseCategoryConfig(r.config_json),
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
      name?: string;
      shortName?: string;
      description?: string;
      icon?: string;
      sortOrder?: number;
      config?: unknown;
    };

    const name = body.name?.trim() || "";
    if (!name) {
      return NextResponse.json({ error: "请填写行业类目名称" }, { status: 400 });
    }
    const shortName = body.shortName?.trim() || name.slice(0, 4);
    const id = generateId("cat");
    const db = getDb();

    db.prepare(
      `INSERT INTO industry_categories (id, name, short_name, description, icon, enabled, sort_order, config_json, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`
    ).run(
      id,
      name,
      shortName,
      body.description?.trim() || "",
      body.icon?.trim() || "sparkles",
      Math.round(Number(body.sortOrder) || 60),
      body.config !== undefined ? JSON.stringify(parseCategoryConfig(body.config)) : "",
      Date.now()
    );

    return NextResponse.json({ id, ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "创建行业类目失败" },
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
      shortName?: string;
      description?: string;
      icon?: string;
      enabled?: boolean;
      sortOrder?: number;
      config?: unknown;
    };

    if (!body.id) {
      return NextResponse.json({ error: "缺少类目 ID" }, { status: 400 });
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM industry_categories WHERE id = ? AND deleted_at IS NULL")
      .get(body.id) as Record<string, unknown> | undefined;

    if (!existing) {
      return NextResponse.json({ error: "行业类目不存在" }, { status: 404 });
    }

    db.prepare(
      `UPDATE industry_categories
       SET name = ?, short_name = ?, description = ?, icon = ?, enabled = ?, sort_order = ?, config_json = ?
       WHERE id = ?`
    ).run(
      body.name?.trim() || existing.name,
      body.shortName?.trim() || existing.short_name,
      body.description !== undefined ? body.description.trim() : existing.description,
      body.icon?.trim() || existing.icon,
      typeof body.enabled === "boolean" ? (body.enabled ? 1 : 0) : existing.enabled,
      body.sortOrder !== undefined ? Math.round(Number(body.sortOrder) || 10) : existing.sort_order,
      body.config !== undefined ? JSON.stringify(parseCategoryConfig(body.config)) : existing.config_json,
      body.id
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "更新类目失败" },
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
    return NextResponse.json({ error: "缺少类目 ID" }, { status: 400 });
  }

  // Soft delete (archive): the category disappears from the studio and admin lists, but its
  // scenes, material images and users' historical works are kept and still show its name.
  const db = getDb();
  db.prepare(
    "UPDATE industry_categories SET deleted_at = ?, enabled = 0 WHERE id = ? AND deleted_at IS NULL"
  ).run(Date.now(), id);
  return NextResponse.json({ ok: true });
}
