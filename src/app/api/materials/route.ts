import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/sqlite";

export async function GET() {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT c.id, c.industry, c.name, c.description, c.default_aspect_ratio, c.default_style_id,
              c.prompt_hint, c.style_summary_zh, c.style_dna_en, c.use_native_reference,
              c.last_distilled_at, c.distilled_count,
              (SELECT COUNT(*) FROM material_items m WHERE m.collection_id = c.id) as item_count
       FROM material_collections c
       WHERE c.enabled = 1
       ORDER BY c.created_at DESC`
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
    last_distilled_at: number | null;
    distilled_count: number;
    item_count: number;
  }>;

  return NextResponse.json({
    collections: rows.map((r) => ({
      id: r.id,
      industry: r.industry,
      name: r.name,
      description: r.description,
      defaultAspectRatio: r.default_aspect_ratio,
      defaultStyleId: r.default_style_id,
      promptHint: r.prompt_hint,
      styleSummaryZh: r.style_summary_zh,
      styleDnaEn: r.style_dna_en,
      useNativeReference: r.use_native_reference === 1,
      lastDistilledAt: r.last_distilled_at,
      distilledCount: r.distilled_count,
      itemCount: r.item_count,
    })),
  });
}
