import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { generateId, getDb } from "@/lib/server/sqlite";
import { purgeFromCategoryConfigs } from "@/lib/server/category-store";
import { parseIndustryIds, sanitizeIndustryIds } from "@/lib/industry-scope";

interface StyleRow {
  id: string;
  name: string;
  description: string;
  prompt_suffix: string;
  industry_ids_json: string;
  enabled: number;
  sort_order: number;
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  const rows = getDb()
    .prepare(
      `SELECT id, name, description, prompt_suffix, industry_ids_json, enabled, sort_order
       FROM style_presets ORDER BY sort_order ASC, created_at ASC`
    )
    .all() as unknown as StyleRow[];
  return NextResponse.json({
    styles: rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      promptSuffix: r.prompt_suffix,
      industryIds: r.id === "none" ? [] : parseIndustryIds(r.industry_ids_json),
      enabled: r.enabled === 1,
      sortOrder: r.sort_order,
    })),
  });
}

function readBody(body: Record<string, unknown>) {
  return {
    name: typeof body.name === "string" ? body.name.trim().slice(0, 20) : undefined,
    description: typeof body.description === "string" ? body.description.trim().slice(0, 60) : undefined,
    promptSuffix: typeof body.promptSuffix === "string" ? body.promptSuffix.trim().slice(0, 600) : undefined,
    industryIds: body.industryIds !== undefined ? sanitizeIndustryIds(body.industryIds) : undefined,
    enabled: typeof body.enabled === "boolean" ? body.enabled : undefined,
    sortOrder: body.sortOrder !== undefined ? Math.round(Number(body.sortOrder) || 0) : undefined,
  };
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  const b = readBody(await request.json());
  if (!b.name) return NextResponse.json({ error: "请填写风格名称" }, { status: 400 });
  if (!b.promptSuffix) {
    return NextResponse.json({ error: "请填写风格对应的英文提示词" }, { status: 400 });
  }
  const id = generateId("sty");
  getDb()
    .prepare(
      `INSERT INTO style_presets (id, name, description, prompt_suffix, industry_ids_json, enabled, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    )
    .run(
      id,
      b.name,
      b.description || "",
      b.promptSuffix,
      JSON.stringify(b.industryIds ?? []),
      b.sortOrder ?? 100,
      Date.now()
    );
  return NextResponse.json({ id, ok: true });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  const raw = await request.json();
  const id = String(raw.id || "");
  const db = getDb();
  const existing = db.prepare("SELECT * FROM style_presets WHERE id = ?").get(id) as StyleRow | undefined;
  if (!existing) return NextResponse.json({ error: "风格不存在" }, { status: 404 });

  const b = readBody(raw);
  if (b.name === "") return NextResponse.json({ error: "风格名称不能为空" }, { status: 400 });
  if (id === "none" && b.enabled === false) {
    return NextResponse.json({ error: "「无额外风格」是系统兜底选项，不能停用" }, { status: 400 });
  }
  if (id !== "none" && b.promptSuffix === "") {
    return NextResponse.json({ error: "英文提示词不能为空" }, { status: 400 });
  }
  const nextIndustryIdsJson =
    id === "none"
      ? "[]"
      : b.industryIds !== undefined
        ? JSON.stringify(b.industryIds)
        : existing.industry_ids_json || "[]";

  db.prepare(
    `UPDATE style_presets SET name = ?, description = ?, prompt_suffix = ?, industry_ids_json = ?, enabled = ?, sort_order = ? WHERE id = ?`
  ).run(
    b.name ?? existing.name,
    b.description ?? existing.description,
    id === "none" ? "" : (b.promptSuffix ?? existing.prompt_suffix),
    nextIndustryIdsJson,
    b.enabled === undefined ? existing.enabled : b.enabled ? 1 : 0,
    b.sortOrder ?? existing.sort_order,
    id
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  const id = request.nextUrl.searchParams.get("id") || "";
  if (id === "none") {
    return NextResponse.json({ error: "「无额外风格」是系统兜底选项，不能删除" }, { status: 400 });
  }
  // Historical works keep their style id; they just show "已删除风格".
  getDb().prepare("DELETE FROM style_presets WHERE id = ?").run(id);
  purgeFromCategoryConfigs("style", id);
  return NextResponse.json({ ok: true });
}
