import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { getDb } from "@/lib/server/sqlite";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const db = getDb();
  const userStats = db
    .prepare(
      `SELECT COUNT(*) as totalUsers,
              COALESCE(SUM(credits), 0) as totalBalance,
              COALESCE(SUM(total_recharged), 0) as totalRecharged,
              COALESCE(SUM(total_consumed), 0) as totalConsumed
       FROM users`
    )
    .get() as {
    totalUsers: number;
    totalBalance: number;
    totalRecharged: number;
    totalConsumed: number;
  };

  const channelCount = (
    db.prepare("SELECT COUNT(*) as cnt FROM api_channels WHERE enabled = 1").get() as {
      cnt: number;
    }
  ).cnt;

  const modelCount = (
    db.prepare("SELECT COUNT(*) as cnt FROM model_pricings WHERE enabled = 1").get() as {
      cnt: number;
    }
  ).cnt;

  const imageCount = (
    db.prepare("SELECT COUNT(*) as cnt FROM image_assets").get() as { cnt: number }
  ).cnt;

  return NextResponse.json({
    stats: {
      totalUsers: userStats.totalUsers,
      totalBalance: userStats.totalBalance,
      totalRecharged: userStats.totalRecharged,
      totalConsumed: userStats.totalConsumed,
      activeChannels: channelCount,
      activeModels: modelCount,
      totalImages: imageCount,
    },
  });
}
