import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { generateId, getDb, getSystemSettings } from "@/lib/server/sqlite";
import { setSessionCookie, signSessionToken } from "@/lib/server/auth";

export async function POST(request: NextRequest) {
  try {
    const settings = getSystemSettings();
    if (settings.allow_register !== "true") {
      return NextResponse.json(
        { error: "管理员当前已关闭新用户注册，请联系管理员开通账号" },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      username?: string;
      email?: string;
      password?: string;
    };

    const username = body.username?.trim() || "";
    const email = body.email?.trim().toLowerCase() || "";
    const password = body.password || "";

    if (!username || username.length < 2 || username.length > 24) {
      return NextResponse.json({ error: "昵称长度需在 2~24 个字符之间" }, { status: 400 });
    }
    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "请输入有效的邮箱地址" }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "密码长度不能少于 6 位" }, { status: 400 });
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(email) as { id: string } | undefined;
    if (existing) {
      return NextResponse.json({ error: "该邮箱已被注册，请直接登录" }, { status: 409 });
    }

    const bonus = Math.max(0, parseInt(settings.register_bonus_credits || "0", 10) || 0);
    const id = generateId("usr");
    const hash = await bcrypt.hash(password, 10);
    const now = Date.now();

    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(
        `INSERT INTO users (id, username, email, password_hash, role, status, credits, total_recharged, total_consumed, created_at)
         VALUES (?, ?, ?, ?, 'USER', 'ACTIVE', ?, ?, 0, ?)`
      ).run(id, username, email, hash, bonus, bonus, now);

      if (bonus > 0) {
        db.prepare(
          `INSERT INTO transactions (id, user_id, type, amount, balance_after, ref_id, remark, created_at)
           VALUES (?, ?, 'BONUS', ?, ?, NULL, ?, ?)`
        ).run(generateId("txn"), id, bonus, bonus, "新用户注册赠送积分", now);
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    const token = await signSessionToken(id, "USER");
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id,
        username,
        email,
        role: "USER",
        status: "ACTIVE",
        credits: bonus,
        totalRecharged: bonus,
        totalConsumed: 0,
        createdAt: now,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "注册失败" },
      { status: 500 }
    );
  }
}
