import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { generateId, getDb } from "@/lib/server/sqlite";
import { deleteImageFile } from "@/lib/server/storage";
import {
  defaultSceneTemplate,
  parseSceneFields,
  sanitizeSceneFields,
} from "@/lib/scene";
import { parseIndustryIds, sanitizeIndustryIds } from "@/lib/industry-scope";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const db = getDb();
  const collections = db
    .prepare(
      `SELECT id, industry, industry_ids_json, name, description, default_aspect_ratio, default_style_id,
              prompt_hint, style_summary_zh, style_dna_en, use_native_reference,
              enabled, last_distilled_at, distilled_count, sort_order, created_at,
              fields_json, prompt_template, subject_mode, subject_prompt
       FROM material_collections
       ORDER BY sort_order ASC, created_at DESC`
    )
    .all() as Array<{
    id: string;
    industry: string;
    industry_ids_json: string;
    name: string;
    description: string;
    default_aspect_ratio: string;
    default_style_id: string;
    prompt_hint: string;
    style_summary_zh: string;
    style_dna_en: string;
    use_native_reference: number;
    enabled: number;
    last_distilled_at: number | null;
    distilled_count: number;
    sort_order: number;
    created_at: number;
    fields_json: string;
    prompt_template: string;
    subject_mode: string;
    subject_prompt: string;
  }>;

  const items = db
    .prepare(
      `SELECT id, collection_id, label, is_primary, created_at
       FROM material_items
       ORDER BY is_primary DESC, created_at DESC`
    )
    .all() as Array<{
    id: string;
    collection_id: string;
    label: string;
    is_primary: number;
    created_at: number;
  }>;

  const itemsByCollection = new Map<
    string,
    Array<{ id: string; url: string; label: string; isPrimary: boolean; createdAt: number }>
  >();

  for (const item of items) {
    const list = itemsByCollection.get(item.collection_id) || [];
    list.push({
      id: item.id,
      url: `/api/materials/image/${item.id}`,
      label: item.label,
      isPrimary: item.is_primary === 1,
      createdAt: item.created_at,
    });
    itemsByCollection.set(item.collection_id, list);
  }

  return NextResponse.json({
    collections: collections.map((c) => {
      const industryIds = parseIndustryIds(c.industry_ids_json, c.industry);
      return {
        id: c.id,
        industry: industryIds[0] || "",
        industryIds,
        name: c.name,
        description: c.description,
        defaultAspectRatio: c.default_aspect_ratio,
        defaultStyleId: c.default_style_id,
        promptHint: c.prompt_hint,
        styleSummaryZh: c.style_summary_zh,
        styleDnaEn: c.style_dna_en,
        useNativeReference: c.use_native_reference === 1,
        enabled: c.enabled === 1,
        lastDistilledAt: c.last_distilled_at,
        distilledCount: c.distilled_count,
        sortOrder: c.sort_order,
        createdAt: c.created_at,
        items: itemsByCollection.get(c.id) || [],
        // Effective form + template (built-in default when the admin hasn't customised them)
        fields: parseSceneFields(c.fields_json, c.name, c.prompt_hint),
        promptTemplate: c.prompt_template || defaultSceneTemplate(c.name),
        usesDefaultForm: !c.fields_json,
        subjectMode: ["optional", "required"].includes(c.subject_mode) ? c.subject_mode : "none",
        subjectPrompt: c.subject_prompt,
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
      industry?: string;
      industryIds?: string[];
      name?: string;
      description?: string;
      defaultAspectRatio?: string;
      defaultStyleId?: string;
      promptHint?: string;
      useNativeReference?: boolean;
    };

    const industryIds =
      body.industryIds !== undefined
        ? sanitizeIndustryIds(body.industryIds)
        : body.industry?.trim()
          ? [body.industry.trim()]
          : [];
    const industry = industryIds[0] || "";
    const name = body.name?.trim() || "";
    if (!name) {
      return NextResponse.json({ error: "请填写素材集名称（如：旅游攻略线路图）" }, { status: 400 });
    }

    const id = generateId("mat");
    const db = getDb();
    db.prepare(
      `INSERT INTO material_collections
        (id, industry, industry_ids_json, name, description, default_aspect_ratio, default_style_id, prompt_hint,
         style_summary_zh, style_dna_en, use_native_reference, enabled, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, 1, ?)`
    ).run(
      id,
      industry,
      JSON.stringify(industryIds),
      name,
      body.description?.trim() || "",
      body.defaultAspectRatio || "3:4",
      body.defaultStyleId || "editorial-lifestyle",
      body.promptHint?.trim() || "",
      body.useNativeReference ? 1 : 0,
      Date.now()
    );

    return NextResponse.json({ id, ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "创建素材集失败" },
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
      industry?: string;
      industryIds?: string[];
      name?: string;
      description?: string;
      defaultAspectRatio?: string;
      defaultStyleId?: string;
      promptHint?: string;
      styleSummaryZh?: string;
      styleDnaEn?: string;
      useNativeReference?: boolean;
      enabled?: boolean;
      fields?: unknown;
      promptTemplate?: string;
      sortOrder?: number;
      subjectMode?: string;
      subjectPrompt?: string;
    };

    if (!body.id) {
      return NextResponse.json({ error: "缺少素材集 ID" }, { status: 400 });
    }

    let fieldsJson: string | undefined;
    if (body.fields !== undefined) {
      const checked = sanitizeSceneFields(body.fields);
      if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });
      // An empty form falls back to the built-in default form
      fieldsJson = checked.fields.length > 0 ? JSON.stringify(checked.fields) : "";
    }
    let promptTemplate: string | undefined;
    if (body.promptTemplate !== undefined) {
      promptTemplate = String(body.promptTemplate).trim().slice(0, 3000);
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM material_collections WHERE id = ?")
      .get(body.id) as Record<string, unknown> | undefined;

    if (!existing) {
      return NextResponse.json({ error: "素材集不存在" }, { status: 404 });
    }

    const nextIndustryIds =
      body.industryIds !== undefined
        ? sanitizeIndustryIds(body.industryIds)
        : body.industry !== undefined
          ? body.industry.trim()
            ? [body.industry.trim()]
            : []
          : parseIndustryIds(existing.industry_ids_json, String(existing.industry || ""));

    db.prepare(
      `UPDATE material_collections
       SET industry = ?, industry_ids_json = ?, name = ?, description = ?, default_aspect_ratio = ?, default_style_id = ?,
           prompt_hint = ?, style_summary_zh = ?, style_dna_en = ?, use_native_reference = ?, enabled = ?,
           fields_json = ?, prompt_template = ?, sort_order = ?, subject_mode = ?, subject_prompt = ?
       WHERE id = ?`
    ).run(
      nextIndustryIds[0] || "",
      JSON.stringify(nextIndustryIds),
      body.name?.trim() || existing.name,
      body.description !== undefined ? body.description.trim() : existing.description,
      body.defaultAspectRatio ?? existing.default_aspect_ratio,
      body.defaultStyleId ?? existing.default_style_id,
      body.promptHint !== undefined ? body.promptHint.trim() : existing.prompt_hint,
      body.styleSummaryZh !== undefined ? body.styleSummaryZh.trim() : existing.style_summary_zh,
      body.styleDnaEn !== undefined ? body.styleDnaEn.trim() : existing.style_dna_en,
      typeof body.useNativeReference === "boolean"
        ? body.useNativeReference
          ? 1
          : 0
        : existing.use_native_reference,
      typeof body.enabled === "boolean" ? (body.enabled ? 1 : 0) : existing.enabled,
      fieldsJson ?? existing.fields_json,
      promptTemplate ?? existing.prompt_template,
      body.sortOrder !== undefined ? Math.round(Number(body.sortOrder) || 10) : existing.sort_order,
      body.subjectMode !== undefined
        ? ["optional", "required"].includes(body.subjectMode)
          ? body.subjectMode
          : "none"
        : existing.subject_mode,
      body.subjectPrompt !== undefined ? String(body.subjectPrompt).trim().slice(0, 1000) : existing.subject_prompt,
      body.id
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "更新素材集失败" },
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
    return NextResponse.json({ error: "缺少素材集 ID" }, { status: 400 });
  }

  const db = getDb();
  const items = db
    .prepare("SELECT file_path FROM material_items WHERE collection_id = ?")
    .all(id) as Array<{ file_path: string }>;

  db.prepare("DELETE FROM material_collections WHERE id = ?").run(id);
  for (const item of items) {
    deleteImageFile(item.file_path);
  }

  return NextResponse.json({ ok: true });
}
