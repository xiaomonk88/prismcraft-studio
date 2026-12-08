import { connection, NextResponse } from "next/server";
import { getDb } from "@/lib/server/sqlite";
import { parseSceneFields, toPublicField } from "@/lib/scene";
import { parseCategoryConfig } from "@/lib/category-config";

/**
 * Public catalog for the studio. Deliberately does NOT include prompt templates, select-option
 * prompt fragments or distilled style DNA — those are compiled server-side in /api/generate.
 */
export async function GET() {
  // Admin edits must show up immediately: never prerender this at build time
  await connection();
  const db = getDb();

  const categories = db
    .prepare(
      `SELECT id, name, short_name, description, icon, sort_order, config_json
       FROM industry_categories
       WHERE enabled = 1 AND deleted_at IS NULL
       ORDER BY sort_order ASC, created_at ASC`
    )
    .all() as Array<{
    id: string;
    name: string;
    short_name: string;
    description: string;
    icon: string;
    sort_order: number;
    config_json: string;
  }>;

  // Names of every category ever created (incl. archived) so historical works keep their label
  const allNames = db.prepare("SELECT id, name FROM industry_categories").all() as Array<{
    id: string;
    name: string;
  }>;

  const scenes = db
    .prepare(
      `SELECT c.id, c.industry, c.name, c.description, c.default_aspect_ratio, c.default_style_id,
              c.prompt_hint, c.style_summary_zh, c.fields_json, c.subject_mode,
              (c.style_dna_en != '') as has_dna,
              (SELECT COUNT(*) FROM material_items m WHERE m.collection_id = c.id) as item_count
       FROM material_collections c
       INNER JOIN industry_categories cat ON cat.id = c.industry AND cat.enabled = 1 AND cat.deleted_at IS NULL
       WHERE c.enabled = 1
       ORDER BY c.sort_order ASC, c.created_at DESC`
    )
    .all() as Array<{
    id: string;
    industry: string;
    name: string;
    description: string;
    default_aspect_ratio: string;
    default_style_id: string;
    prompt_hint: string;
    style_summary_zh: string;
    fields_json: string;
    subject_mode: string;
    has_dna: number;
    item_count: number;
  }>;

  const styles = db
    .prepare(
      `SELECT id, name, description FROM style_presets WHERE enabled = 1 ORDER BY sort_order ASC, created_at ASC`
    )
    .all() as Array<{ id: string; name: string; description: string }>;

  const enabledIds = new Set(categories.map((c) => c.id));
  const layouts = db
    .prepare(
      `SELECT id, name, industry, aspect_ratio, scene_hint, regions_json, sort_order
       FROM layout_presets
       WHERE enabled = 1
       ORDER BY sort_order ASC, created_at DESC`
    )
    .all() as Array<{
    id: string;
    name: string;
    industry: string;
    aspect_ratio: string;
    scene_hint: string;
    regions_json: string;
    sort_order: number;
  }>;

  return NextResponse.json({
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      shortName: c.short_name,
      description: c.description,
      icon: c.icon,
      enabled: true,
      sortOrder: c.sort_order,
      config: parseCategoryConfig(c.config_json),
    })),
    // Names only — the English style prompt text stays on the server
    styles: styles.map((st) => ({ id: st.id, name: st.name, description: st.description })),
    categoryNames: Object.fromEntries(allNames.map((c) => [c.id, c.name])),
    scenes: scenes.map((s) => ({
      id: s.id,
      industry: s.industry,
      name: s.name,
      description: s.description,
      defaultAspectRatio: s.default_aspect_ratio,
      defaultStyleId: s.default_style_id,
      styleSummaryZh: s.style_summary_zh,
      hasStyleDna: s.has_dna === 1,
      subjectMode: ["optional", "required"].includes(s.subject_mode) ? s.subject_mode : "none",
      fields: parseSceneFields(s.fields_json, s.name, s.prompt_hint).map(toPublicField),
      itemCount: s.item_count,
    })),
    layoutPresets: layouts
      .filter((l) => !l.industry || enabledIds.has(l.industry))
      .map((l) => {
        let regions = [];
        try {
          regions = JSON.parse(l.regions_json || "[]");
        } catch {
          regions = [];
        }
        return {
          id: l.id,
          name: l.name,
          industry: l.industry || undefined,
          aspectRatio: l.aspect_ratio || "3:4",
          sceneHint: l.scene_hint || "",
          regions,
        };
      }),
  });
}
