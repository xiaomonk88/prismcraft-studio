import { connection, NextResponse } from "next/server";
import { getDb } from "@/lib/server/sqlite";
import { parseSceneFields, toPublicField } from "@/lib/scene";
import { parseCategoryConfig } from "@/lib/category-config";
import { parseIndustryIds } from "@/lib/industry-scope";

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

  const enabledIds = new Set(categories.map((c) => c.id));

  const scenes = db
    .prepare(
      `SELECT c.id, c.industry, c.industry_ids_json, c.name, c.description, c.default_aspect_ratio, c.default_style_id,
              c.prompt_hint, c.style_summary_zh, c.fields_json, c.subject_mode,
              (c.style_dna_en != '') as has_dna,
              (SELECT COUNT(*) FROM material_items m WHERE m.collection_id = c.id) as item_count
       FROM material_collections c
       WHERE c.enabled = 1
       ORDER BY c.sort_order ASC, c.created_at DESC`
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
    fields_json: string;
    subject_mode: string;
    has_dna: number;
    item_count: number;
  }>;

  const styles = db
    .prepare(
      `SELECT id, name, description, industry_ids_json FROM style_presets WHERE enabled = 1 ORDER BY sort_order ASC, created_at ASC`
    )
    .all() as Array<{ id: string; name: string; description: string; industry_ids_json: string }>;

  const layouts = db
    .prepare(
      `SELECT id, name, industry, industry_ids_json, aspect_ratio, scene_hint, regions_json, sort_order
       FROM layout_presets
       WHERE enabled = 1
       ORDER BY sort_order ASC, created_at DESC`
    )
    .all() as Array<{
    id: string;
    name: string;
    industry: string;
    industry_ids_json: string;
    aspect_ratio: string;
    scene_hint: string;
    regions_json: string;
    sort_order: number;
  }>;

  const visibleScenes = scenes
    .map((s) => ({
      ...s,
      industryIds: parseIndustryIds(s.industry_ids_json, s.industry),
    }))
    .filter((s) => s.industryIds.length === 0 || s.industryIds.some((id) => enabledIds.has(id)));

  const visibleStyles = styles
    .map((st) => ({
      id: st.id,
      name: st.name,
      description: st.description,
      industryIds: parseIndustryIds(st.industry_ids_json),
    }))
    .filter((st) => st.industryIds.length === 0 || st.industryIds.some((id) => enabledIds.has(id)));

  const visibleLayouts = layouts
    .map((l) => ({
      ...l,
      industryIds: parseIndustryIds(l.industry_ids_json, l.industry),
    }))
    .filter((l) => l.industryIds.length === 0 || l.industryIds.some((id) => enabledIds.has(id)));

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
    styles: visibleStyles,
    categoryNames: Object.fromEntries(allNames.map((c) => [c.id, c.name])),
    scenes: visibleScenes.map((s) => ({
      id: s.id,
      industry: s.industryIds[0] || "",
      industryIds: s.industryIds,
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
    layoutPresets: visibleLayouts.map((l) => {
      let regions = [];
      try {
        regions = JSON.parse(l.regions_json || "[]");
      } catch {
        regions = [];
      }
      return {
        id: l.id,
        name: l.name,
        industry: l.industryIds[0] || undefined,
        industryIds: l.industryIds,
        aspectRatio: l.aspect_ratio || "3:4",
        sceneHint: l.scene_hint || "",
        regions,
      };
    }),
  });
}
