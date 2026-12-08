import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { requireAdmin } from "@/lib/server/auth";
import { generateId, getDb } from "@/lib/server/sqlite";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const q = request.nextUrl.searchParams.get("q")?.trim().toLowerCase() || "";
  const db = getDb();

  const rows = (
    q
      ? db
          .prepare(
            `SELECT id, username, email, role, status, credits, total_recharged, total_consumed, created_at
             FROM users
             WHERE LOWER(username) LIKE ? OR LOWER(email) LIKE ?
             ORDER BY created_at DESC`
          )
          .all(`%${q}%`, `%${q}%`)
      : db
          .prepare(
            `SELECT id, username, email, role, status, credits, total_recharged, total_consumed, created_at
             FROM users
             ORDER BY created_at DESC`
          )
          .all()
  ) as Array<{
    id: string;
    username: string;
    email: string;
    role: "USER" | "ADMIN";
    status: "ACTIVE" | "BANNED";
    credits: number;
    total_recharged: number;
    total_consumed: number;
    created_at: number;
  }>;

  return NextResponse.json({
    users: rows.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      role: u.role,
      status: u.status,
      credits: u.credits,
      totalRecharged: u.total_recharged,
      totalConsumed: u.total_consumed,
      createdAt: u.created_at,
    })),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      username?: string;
      email?: string;
      password?: string;
      role?: "USER" | "ADMIN";
      initialCredits?: number;
    };

    const username = body.username?.trim() || "";
    const email = body.email?.trim().toLowerCase() || "";
    const password = body.password || "";
    const role = body.role === "ADMIN" ? "ADMIN" : "USER";
    const initialCredits = Math.max(0, Math.round(Number(body.initialCredits) || 0));

    if (!username || !email || password.length < 6) {
      return NextResponse.json(
        { error: "请填写昵称、邮箱及至少 6 位密码" },
        { status: 400 }
      );
    }

    const db = getDb();
    const exists = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (exists) {
      return NextResponse.json({ error: "该邮箱已存在" }, { status: 409 });
    }

    const id = generateId("usr");
    const hash = await bcrypt.hash(password, 10);
    const now = Date.now();

    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(
        `INSERT INTO users (id, username, email, password_hash, role, status, credits, total_recharged, total_consumed, must_change_password, created_at)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?, 0, 1, ?)`
      ).run(id, username, email, hash, role, initialCredits, initialCredits, now);

      if (initialCredits > 0) {
        db.prepare(
          `INSERT INTO transactions (id, user_id, type, amount, balance_after, ref_id, remark, created_at)
           VALUES (?, ?, 'ADMIN_ADJUST', ?, ?, ?, ?, ?)`
        ).run(
          generateId("txn"),
          id,
          initialCredits,
          initialCredits,
          auth.user.id,
          "管理员建号初始加款",
          now
        );
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return NextResponse.json({ id, ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "创建用户失败" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      id?: string;
      status?: "ACTIVE" | "BANNED";
      role?: "USER" | "ADMIN";
      newPassword?: string;
      creditDelta?: number; // Positive to add credits, negative to deduct
      remark?: string;
    };

    if (!body.id) {
      return NextResponse.json({ error: "缺少用户 ID" }, { status: 400 });
    }

    const db = getDb();
    const target = db
      .prepare("SELECT id, role, status, credits, total_recharged FROM users WHERE id = ?")
      .get(body.id) as
      | {
          id: string;
          role: "USER" | "ADMIN";
          status: "ACTIVE" | "BANNED";
          credits: number;
          total_recharged: number;
        }
      | undefined;

    if (!target) {
      return NextResponse.json({ error: "用户不存在" }, { status: 404 });
    }

    if (body.id === auth.user.id && body.status === "BANNED") {
      return NextResponse.json({ error: "不能禁用当前登录的管理员账号" }, { status: 400 });
    }

    db.exec("BEGIN IMMEDIATE");
    try {
      if (body.status === "ACTIVE" || body.status === "BANNED") {
        db.prepare("UPDATE users SET status = ? WHERE id = ?").run(body.status, body.id);
      }
      if (body.role === "USER" || body.role === "ADMIN") {
        db.prepare("UPDATE users SET role = ? WHERE id = ?").run(body.role, body.id);
      }
      if (body.newPassword && body.newPassword.length >= 6) {
        const hash = bcrypt.hashSync(body.newPassword, 10);
        // The user must pick their own password on next login
        db.prepare("UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?").run(
          hash,
          body.id
        );
      }

      if (body.creditDelta !== undefined && Number(body.creditDelta) !== 0) {
        const delta = Math.round(Number(body.creditDelta));
        const nextBalance = Math.max(0, target.credits + delta);
        const actualDelta = nextBalance - target.credits;
        const nextRecharged =
          actualDelta > 0 ? target.total_recharged + actualDelta : target.total_recharged;

        db.prepare(
          "UPDATE users SET credits = ?, total_recharged = ? WHERE id = ?"
        ).run(nextBalance, nextRecharged, body.id);

        db.prepare(
          `INSERT INTO transactions (id, user_id, type, amount, balance_after, ref_id, remark, created_at)
           VALUES (?, ?, 'ADMIN_ADJUST', ?, ?, ?, ?, ?)`
        ).run(
          generateId("txn"),
          body.id,
          actualDelta,
          nextBalance,
          auth.user.id,
          body.remark?.trim() || (actualDelta > 0 ? "管理员人工充值加款" : "管理员人工扣减积分"),
          Date.now()
        );
      }

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "更新用户失败" },
      { status: 500 }
    );
  }
}
