import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { getDb } from "@/lib/server/sqlite";
import { parseIndustryIds, sanitizeIndustryIds } from "@/lib/industry-scope";

type ResourceType = "materials" | "styles" | "layouts" | "models";

const TABLE_MAP: Record<ResourceType, { table: string; hasLegacyIndustry: boolean }> = {
  materials: { table: "material_collections", hasLegacyIndustry: true },
  styles: { table: "style_presets", hasLegacyIndustry: false },
  layouts: { table: "layout_presets", hasLegacyIndustry: true },
  models: { table: "model_pricings", hasLegacyIndustry: false },
};

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      resource?: ResourceType;
      ids?: unknown;
      industryIds?: unknown;
      mode?: "replace" | "add";
    };

    const meta = body.resource ? TABLE_MAP[body.resource] : undefined;
    if (!meta) {
      return NextResponse.json({ error: "不支持的资源类型" }, { status: 400 });
    }

    const ids = sanitizeIndustryIds(body.ids).slice(0, 200);
    if (ids.length === 0) {
      return NextResponse.json({ error: "请至少选择 1 项" }, { status: 400 });
    }

    const targetIds = sanitizeIndustryIds(body.industryIds);
    const mode = body.mode === "add" ? "add" : "replace";

    const db = getDb();
    let updated = 0;

    db.exec("BEGIN IMMEDIATE");
    try {
      const selectStmt = meta.hasLegacyIndustry
        ? db.prepare(`SELECT id, industry, industry_ids_json FROM ${meta.table} WHERE id = ?`)
        : db.prepare(`SELECT id, industry_ids_json FROM ${meta.table} WHERE id = ?`);

      const updateStmt = meta.hasLegacyIndustry
        ? db.prepare(`UPDATE ${meta.table} SET industry = ?, industry_ids_json = ? WHERE id = ?`)
        : db.prepare(`UPDATE ${meta.table} SET industry_ids_json = ? WHERE id = ?`);

      for (const id of ids) {
        if (body.resource === "styles" && id === "none") continue;
        const row = selectStmt.get(id) as
          | { id: string; industry?: string; industry_ids_json?: string }
          | undefined;
        if (!row) continue;

        let nextIds: string[];
        if (mode === "add") {
          const current = parseIndustryIds(row.industry_ids_json, row.industry);
          // Universal ([]) already covers all industries; adding specific ones keeps it universal
          if (current.length === 0 || targetIds.length === 0) {
            nextIds = [];
          } else {
            nextIds = sanitizeIndustryIds([...current, ...targetIds]);
          }
        } else {
          nextIds = targetIds;
        }

        if (meta.hasLegacyIndustry) {
          updateStmt.run(nextIds[0] || "", JSON.stringify(nextIds), id);
        } else {
          updateStmt.run(JSON.stringify(nextIds), id);
        }
        updated++;
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return NextResponse.json({ ok: true, updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "批量更新失败" },
      { status: 500 }
    );
  }
}
