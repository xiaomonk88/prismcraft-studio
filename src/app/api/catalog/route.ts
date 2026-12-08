import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/sqlite";

export async function GET() {
  const db = getDb();

  const categories = db
    .prepare(
      `SELECT id, name, short_name, description, icon, enabled, sort_order
       FROM industry_categories
       WHERE enabled = 1
       ORDER BY sort_order ASC, created_at ASC`
    )
    .all() as Array<{
    id: string;
    name: string;
    short_name: string;
    description: string;
    icon: string;
    enabled: number;
    sort_order: number;
  }>;

  const scenes = db
    .prepare(
      `SELECT c.id, c.industry, c.name, c.description, c.default_aspect_ratio, c.default_style_id,
              c.prompt_hint, c.style_summary_zh, c.style_dna_en, c.use_native_reference,
              c.fields_json, c.prompt_template, c.sort_order,
              (SELECT COUNT(*) FROM material_items m WHERE m.collection_id = c.id) as item_count
       FROM material_collections c
       INNER JOIN industry_categories cat ON cat.id = c.industry AND cat.enabled = 1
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
    style_dna_en: string;
    use_native_reference: number;
    fields_json: string;
    prompt_template: string;
    sort_order: number;
    item_count: number;
  }>;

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
    })),
    scenes: scenes.map((s) => {
      let parsedFields = null;
      if (s.fields_json) {
        try {
          parsedFields = JSON.parse(s.fields_json);
        } catch {
          parsedFields = null;
        }
      }
      return {
        id: s.id,
        industry: s.industry,
        name: s.name,
        description: s.description,
        defaultAspectRatio: s.default_aspect_ratio,
        defaultStyleId: s.default_style_id,
        promptHint: s.prompt_hint,
        styleSummaryZh: s.style_summary_zh,
        styleDnaEn: s.style_dna_en,
        useNativeReference: s.use_native_reference === 1,
        fields: parsedFields,
        promptTemplate: s.prompt_template || "",
        itemCount: s.item_count,
      };
    }),
    layoutPresets: layouts.map((l) => {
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
