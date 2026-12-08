import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/sqlite";

export async function GET() {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, type, amount, balance_after, ref_id, remark, created_at
       FROM transactions
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 100`
    )
    .all(auth.user.id) as Array<{
    id: string;
    type: string;
    amount: number;
    balance_after: number;
    ref_id: string | null;
    remark: string | null;
    created_at: number;
  }>;

  return NextResponse.json({
    transactions: rows.map((r) => ({
      id: r.id,
      type: r.type,
      amount: r.amount,
      balanceAfter: r.balance_after,
      refId: r.ref_id,
      remark: r.remark,
      createdAt: r.created_at,
    })),
  });
}
