import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { generateId, getDb } from "@/lib/server/sqlite";
import type { LayoutRegion } from "@/types/studio";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, name, industry, aspect_ratio, scene_hint, regions_json, enabled, sort_order, created_at
       FROM layout_presets
       ORDER BY sort_order ASC, created_at DESC`
    )
    .all() as Array<{
    id: string;
    name: string;
    industry: string;
    aspect_ratio: string;
    scene_hint: string;
    regions_json: string;
    enabled: number;
    sort_order: number;
    created_at: number;
  }>;

  return NextResponse.json({
    layouts: rows.map((r) => {
      let regions: Omit<LayoutRegion, "id">[] = [];
      try {
        regions = JSON.parse(r.regions_json || "[]");
      } catch {
        regions = [];
      }
      return {
        id: r.id,
        name: r.name,
        industry: r.industry,
        aspectRatio: r.aspect_ratio,
        sceneHint: r.scene_hint,
        regions,
        enabled: r.enabled === 1,
        sortOrder: r.sort_order,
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
      industry?: string;
      aspectRatio?: string;
      sceneHint?: string;
      regions?: Array<Omit<LayoutRegion, "id"> & { id?: string }>;
      sortOrder?: number;
    };

    const name = body.name?.trim() || "";
    if (!name) {
      return NextResponse.json({ error: "请填写构图预设名称" }, { status: 400 });
    }

    const cleanRegions = Array.isArray(body.regions)
      ? body.regions.map((r) => ({
          depth: r.depth,
          content: r.content || "",
          x: Math.round(Number(r.x) || 0),
          y: Math.round(Number(r.y) || 0),
          w: Math.round(Number(r.w) || 40),
          h: Math.round(Number(r.h) || 30),
        }))
      : [];

    const id = generateId("lay");
    const db = getDb();
    db.prepare(
      `INSERT INTO layout_presets
        (id, name, industry, aspect_ratio, scene_hint, regions_json, enabled, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
    ).run(
      id,
      name,
      body.industry?.trim() || "",
      body.aspectRatio?.trim() || "3:4",
      body.sceneHint?.trim() || "",
      JSON.stringify(cleanRegions),
      Math.round(Number(body.sortOrder) || 50),
      Date.now()
    );

    return NextResponse.json({ id, ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "创建构图预设失败" },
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
      industry?: string;
      aspectRatio?: string;
      sceneHint?: string;
      regions?: Array<Omit<LayoutRegion, "id"> & { id?: string }>;
      enabled?: boolean;
      sortOrder?: number;
    };

    if (!body.id) {
      return NextResponse.json({ error: "缺少预设 ID" }, { status: 400 });
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM layout_presets WHERE id = ?")
      .get(body.id) as Record<string, unknown> | undefined;

    if (!existing) {
      return NextResponse.json({ error: "构图预设不存在" }, { status: 404 });
    }

    const regionsJson = Array.isArray(body.regions)
      ? JSON.stringify(
          body.regions.map((r) => ({
            depth: r.depth,
            content: r.content || "",
            x: Math.round(Number(r.x) || 0),
            y: Math.round(Number(r.y) || 0),
            w: Math.round(Number(r.w) || 40),
            h: Math.round(Number(r.h) || 30),
          }))
        )
      : existing.regions_json;

    db.prepare(
      `UPDATE layout_presets
       SET name = ?, industry = ?, aspect_ratio = ?, scene_hint = ?, regions_json = ?, enabled = ?, sort_order = ?
       WHERE id = ?`
    ).run(
      body.name?.trim() || existing.name,
      body.industry !== undefined ? body.industry.trim() : existing.industry,
      body.aspectRatio?.trim() || existing.aspect_ratio,
      body.sceneHint !== undefined ? body.sceneHint.trim() : existing.scene_hint,
      regionsJson,
      typeof body.enabled === "boolean" ? (body.enabled ? 1 : 0) : existing.enabled,
      body.sortOrder !== undefined ? Math.round(Number(body.sortOrder) || 10) : existing.sort_order,
      body.id
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "更新构图预设失败" },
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
    return NextResponse.json({ error: "缺少预设 ID" }, { status: 400 });
  }

  const db = getDb();
  db.prepare("DELETE FROM layout_presets WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
