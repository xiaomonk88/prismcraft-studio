import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/server/sqlite";
import { setSessionCookie, signSessionToken } from "@/lib/server/auth";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };
    const email = body.email?.trim().toLowerCase() || "";
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json({ error: "请输入邮箱和密码" }, { status: 400 });
    }

    const db = getDb();
    const row = db
      .prepare(
        `SELECT id, username, email, password_hash, role, status, credits, total_recharged, total_consumed, created_at
         FROM users WHERE email = ?`
      )
      .get(email) as
      | {
          id: string;
          username: string;
          email: string;
          password_hash: string;
          role: "USER" | "ADMIN";
          status: "ACTIVE" | "BANNED";
          credits: number;
          total_recharged: number;
          total_consumed: number;
          created_at: number;
        }
      | undefined;

    if (!row) {
      return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
    }

    if (row.status !== "ACTIVE") {
      return NextResponse.json({ error: "该账号已被管理员禁用" }, { status: 403 });
    }

    const ok = await bcrypt.compare(password, row.password_hash);
    if (!ok) {
      return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
    }

    const token = await signSessionToken(row.id, row.role);
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: row.id,
        username: row.username,
        email: row.email,
        role: row.role,
        status: row.status,
        credits: row.credits,
        totalRecharged: row.total_recharged,
        totalConsumed: row.total_consumed,
        createdAt: row.created_at,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "登录失败" },
      { status: 500 }
    );
  }
}
