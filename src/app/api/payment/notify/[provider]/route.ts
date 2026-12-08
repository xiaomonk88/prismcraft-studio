import { NextRequest, NextResponse } from "next/server";

/**
 * Reserved asynchronous payment callback endpoint for Alipay / WeChat Pay / Epay.
 * When merchant credentials are configured in production:
 * 1. Verify the provider's cryptographic signature strictly.
 * 2. Look up `recharge_orders` by `orderId` inside a SQLite `BEGIN IMMEDIATE` transaction.
 * 3. Ensure idempotency (`status === 'PENDING'`), mark `PAID`, credit `users.credits`, and insert `transactions` row.
 */
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  return NextResponse.json(
    {
      ok: false,
      provider,
      message: "在线支付回调接口已预留，配置对应商户公钥与验签逻辑后生效。",
    },
    { status: 501 }
  );
}
