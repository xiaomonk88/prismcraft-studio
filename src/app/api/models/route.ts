import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/sqlite";

export async function GET() {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT m.id, m.display_name, m.model_id, m.price_standard, m.price_hd, m.price_ultra, m.sort_order,
              c.name as channel_name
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
    sort_order: number;
    channel_name: string;
  }>;

  return NextResponse.json({
    models: rows.map((r) => ({
      id: r.id,
      displayName: r.display_name,
      modelId: r.model_id,
      priceStandard: r.price_standard,
      priceHd: r.price_hd,
      priceUltra: r.price_ultra,
      channelName: r.channel_name,
    })),
  });
}
