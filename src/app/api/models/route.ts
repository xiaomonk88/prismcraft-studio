import { connection, NextResponse } from "next/server";
import type { AspectRatioId, PublicModelPricing } from "@/types/studio";
import { getDb } from "@/lib/server/sqlite";
import { parseParamConfig, QUALITY_ORDER, RATIO_ORDER, sizeToRatioLabel } from "@/lib/model-config";
import { parseIndustryIds } from "@/lib/industry-scope";

export async function GET() {
  // Admin edits must show up immediately: never prerender this at build time
  await connection();
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT m.id, m.display_name, m.model_id, m.price_standard, m.price_hd, m.price_ultra,
              m.param_config_json, m.industry_ids_json, m.sort_order
       FROM model_pricings m
       INNER JOIN api_channels c ON c.id = m.channel_id
       WHERE m.enabled = 1 AND c.enabled = 1
       ORDER BY m.sort_order ASC, m.created_at DESC`
    )
    .all() as Array<{
    id: string;
    display_name: string;
    model_id: string;
    price_standard: number;
    price_hd: number;
    price_ultra: number;
    param_config_json: string;
    industry_ids_json: string;
    sort_order: number;
  }>;

  const models: PublicModelPricing[] = rows.map((r) => {
    const cfg = parseParamConfig(r.param_config_json, r.model_id);
    const prices = { standard: r.price_standard, hd: r.price_hd, ultra: r.price_ultra };
    const actualRatios: Partial<Record<AspectRatioId, string>> = {};
    for (const ratio of RATIO_ORDER) {
      const actual = sizeToRatioLabel(cfg.sizes[ratio]);
      if (actual && actual !== ratio) actualRatios[ratio] = actual;
    }
    return {
      id: r.id,
      displayName: r.display_name,
      modelId: r.model_id,
      tiers: QUALITY_ORDER.filter((q) => cfg.tiers[q].enabled).map((q) => ({ id: q, price: prices[q] })),
      actualRatios,
      supportsEdit: cfg.supportsEdit,
      industryIds: parseIndustryIds(r.industry_ids_json),
    };
  });

  return NextResponse.json({ models });
}
