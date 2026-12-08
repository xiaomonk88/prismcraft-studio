import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { generateId, getDb, getSystemSettings } from "@/lib/server/sqlite";
import { PAYMENT_PROVIDERS, type PaymentProviderId } from "@/lib/server/payment";

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      provider?: PaymentProviderId;
      amountYuan?: number;
    };

    const providerId = body.provider || "alipay";
    const adapter = PAYMENT_PROVIDERS[providerId];
    if (!adapter) {
      return NextResponse.json({ error: "不支持的支付渠道" }, { status: 400 });
    }

    const amountYuan = Number(body.amountYuan);
    if (!Number.isFinite(amountYuan) || amountYuan < 1 || amountYuan > 10000) {
      return NextResponse.json({ error: "充值金额需在 1 ~ 10000 元之间" }, { status: 400 });
    }

    const settings = getSystemSettings();
    const creditsPerYuan = Math.max(1, parseInt(settings.credits_per_yuan || "10", 10) || 10);
    const amountFen = Math.round(amountYuan * 100);
    const credits = Math.round(amountYuan * creditsPerYuan);

    const orderId = generateId("ord");
    const now = Date.now();

    const db = getDb();
    db.prepare(
      `INSERT INTO recharge_orders (id, user_id, provider, amount_fen, credits, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'PENDING', ?)`
    ).run(orderId, auth.user.id, providerId, amountFen, credits, now);

    const origin = request.nextUrl.origin;
    const result = await adapter.createOrder({
      orderId,
      amountFen,
      credits,
      subject: `PrismCraft 积分充值 (${credits} 积分)`,
      notifyUrl: `${origin}/api/payment/notify/${providerId}`,
      returnUrl: `${origin}/`,
    });

    return NextResponse.json({
      orderId,
      amountYuan,
      credits,
      provider: providerId,
      ...result,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "创建充值订单失败" },
      { status: 500 }
    );
  }
}
